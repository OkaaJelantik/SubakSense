# Product Requirements Document (PRD): SubakSense Simulation & DSS Platform

**Versi Dokumen:** 1.0  
**Konteks Proyek:** PKM-KC — *Sistem Telemetri dan Pendukung Pembagian Air Subak Berbasis LoRa dan Game Theory untuk Alokasi Tektek*  
**Target Pembaca:** AI Coding Agent (Implementasi Kode) & Pengembang/Tim PKM (Setup Simulator & Pengujian)

---

## 1. Ringkasan Produk & Batasan Tanggung Jawab

**SubakSense** adalah platform simulasi dan Sistem Pendukung Keputusan (DSS) berbasis web untuk manajemen irigasi komunal Subak di Bali. Sistem ini memvisualisasikan lapisan fisik lapangan secara interaktif dalam ruang 3D, mengalirkan data elevasi muka air melalui jaringan telemetri LoRaWAN AS923-2, menghitung debit aktual pada bangunan ukur *Tembuku Penyahcah*, dan menghasilkan rekomendasi alokasi air berbasis *Game Theory* (*Bankruptcy Rules*: CEA & CEL) dalam satuan adat **tektek** untuk musyawarah *Sangkepan* bersama *Pekaseh*.

### 1.1 Matriks Pembagian Tugas (Scope Boundary)

Agar proses pengembangan efisien dan bebas hambatan infrastruktur, tanggung jawab dibagi secara ketat sebagai berikut:

| Pihak | Ruang Lingkup Tanggung Jawab |
| :--- | :--- |
| **User (Tim PKM)** | **Setup Infrastruktur & Pengujian (Testing Only):**<br>1. Menjalankan container Docker untuk **ChirpStack v4** (region `AS923-2`), Mosquitto MQTT Broker, PostgreSQL, dan Redis.<br>2. Menjalankan **LWN-Simulator** (Web GUI) serta mendaftarkan Virtual Gateway dan Virtual End-Node.<br>3. Menyalin skrip *Payload Codec* hasil generasi AI Agent ke dalam pengaturan *Device Profile* di ChirpStack UI.<br>4. Menjalankan aplikasi hasil kodingan AI Agent dan melakukan *end-to-end functional testing*. |
| **AI Coding Agent** | **Full-Stack Software Development:**<br>1. **ChirpStack Payload Codec (`codec/`):** Skrip dekoder biner JavaScript untuk ChirpStack v4.<br>2. **Backend DSS & IoT Bridge (`backend/`):** Server API, WebSocket real-time hub, mesin hidrolika ambang lebar, solver *Bankruptcy Rules* (CEA & CEL), penyimpanan riwayat, dan jembatan integrasi ke LWN-Simulator/ChirpStack.<br>3. **Interactive 3D Web Simulation (`frontend-3d/`):** Aplikasi 3D berbasis Three.js dengan sistem navigasi *chunk* bergaya gim, kontrol simulasi elevasi muka air, animasi aliran/transmisi radio, dan mode *exploded view* inspeksi komponen.<br>4. **SubakSense Web Dashboard DSS (`frontend-dss/`):** Antarmuka web 5 halaman sesuai *Information Architecture* proposal untuk pemantauan telemetri dan pengambilan keputusan *Pekaseh*.<br>5. **Konfigurasi & Seeding:** File `.env.example`, skema database otomatis (SQLite/PostgreSQL), dan data awal (*seed*) blok Subak agar siap uji tanpa konfigurasi rumit. |

---

## 2. Arsitektur Sistem & Alur Data Real-Time

Sistem terdiri atas empat komponen terhubung yang disinkronkan secara *real-time* melalui WebSocket dan HTTP/MQTT:

```text
+-----------------------+       WebSocket / REST        +-----------------------+
|   Frontend 3D (Web)   | ----------------------------> |  Backend DSS & Bridge |
|  (Three.js Simulation)| <---------------------------- |  (Node.js / FastAPI)  |
+-----------------------+      Real-time State Sync     +-----------------------+
            |                                              ^                 |
            | (Mode ChirpStack: Trigger Payload)           | HTTP/MQTT       | WebSocket
            v                                              | Webhook         v
+-----------------------+    Semtech UDP (Port 1700)   +-----------------------+   +-----------------------+
|     LWN-Simulator     | ---------------------------> |     ChirpStack v4     |   |   Frontend DSS Web    |
| (Virtual Node & GW)   |                              | (AS923-2 & JS Codec)  |   |   (SubakSense UI)     |
+-----------------------+                              +-----------------------+   +-----------------------+
```

### 2.1 Mode Operasi Backend (`SIMULATION_MODE`)
Untuk mempermudah pengujian bertahap oleh User, Backend **wajib** mendukung dua mode melalui variabel lingkungan `SIMULATION_MODE`:
1. `chirpstack` **(Mode Integrasi Penuh):** Slider elevasi air ($H$) di Web 3D mengirim perintah ke Backend $\rightarrow$ Backend memanggil WebSocket API `ChangePayload` milik LWN-Simulator $\rightarrow$ LWN-Simulator mengirim frame LoRaWAN ke ChirpStack $\rightarrow$ ChirpStack mendekode payload dan memanggil HTTP Webhook `/api/telemetry/uplink` pada Backend DSS.
2. `loopback` **(Mode Uji Cepat Mandiri):** Slider elevasi air ($H$) di Web 3D dikirim ke Backend, disimulasikan latensi jaringan LoRa singkat ($\approx 300\text{ ms}$), lalu langsung diproses oleh mesin DSS tanpa menunggu container ChirpStack/LWN-Simulator aktif.

---

## 3. Spesifikasi Modul 1: ChirpStack Payload Codec (`codec/chirpstack_codec.js`)

Sesuai rancangan alat hemat daya di proposal, End-Node hanya mengirimkan paket payload biner ringkas berisi nilai ketinggian muka air relatif terhadap puncak ambang ($H$) dan status tegangan baterai.

* **Format Payload Uplink (`fPort = 1`, total 3 byte Big-Endian):**
  * `Byte 0..1` (`uint16`): Tinggi muka air $H$ dalam satuan milimeter ($\text{mm}$). Contoh: $H = 42.0\text{ cm} = 420\text{ mm} \rightarrow \text{hex } \texttt{0x01A4}$.
  * `Byte 2` (`uint8`): Persentase kapasitas baterai Li-ion 18650 ($0\text{--}100\%$).
* **Spesifikasi Fungsi JavaScript (Standar ChirpStack v4):**
  * Harus mengimplementasikan `function decodeUplink(input)` yang mengembalikan objek `{ data: { water_level_mm, water_level_cm, battery_pct }, warnings: [], errors: [] }`.
  * Harus menyertakan validasi panjang byte (`input.bytes.length < 3` mengembalikan pesan error).

---

## 4. Spesifikasi Modul 2: Backend DSS & Mesin Matematis (`backend/`)

### 4.1 Rekomendasi Stack Teknologi
* **Runtime & Framework:** Node.js (TypeScript) dengan Express/Fastify + library `ws` (WebSocket) + `better-sqlite3` (zero-config local database agar User tidak perlu setup skema SQL manual).
* **Port Default:** `3001` (REST API & WebSocket Server).

### 4.2 Mesin Konversi Hidrolika (Bendung Ambang Lebar)
Saat menerima data elevasi muka air $H$ (dikonversi dari $\text{cm}$ ke $\text{m}$), server menghitung debit aktual tersedia $E(t)$ di *Tembuku Penyahcah* menggunakan persamaan aliran kritis ambang lebar (Chow, 2009):

$$Q = C \times b \times H^{3/2}$$

dengan koefisien teoretis default:

$$C = \left(\frac{2}{3}\right)^{3/2} \times \sqrt{g} \approx 1.705$$

* **Parameter Kalibrasi (dapat diubah lewat pengaturan sistem):**
  * $C$: Koefisien debit terkalibrasi (default: $1.705$).
  * $b$: Lebar ambang persegi panjang *Tembuku Penyahcah* dalam meter (default: $0.50\text{ m}$).
  * $g$: Percepatan gravitasi ($9.81\text{ m/s}^2$).
* **Konversi Satuan:**
  * Debit dalam liter per detik: $Q_{\text{L/s}} = Q \times 1000$.
  * Debit dalam meter kubik per jam: $Q_{\text{m}^3/\text{jam}} = Q \times 3600$.
  * Konversi ke satuan adat **Tektek**: $\text{Tektek} = \frac{Q_{\text{L/s}}}{k_{\text{tektek}}}$, dengan $k_{\text{tektek}}$ default $= 15.0\text{ L/s per tektek}$ (dapat dikonfigurasi).

### 4.3 Kalkulasi Klaim Dinamis ($c_i$) & Sistem *Nyorog*
Sistem memodelkan 3 blok layanan irigasi Subak (sebagaimana prototipe *SubakSense*):
1. **Blok A — Subak Anyar (Hulu):** Luas lahan default $12.0\text{ ha}$
2. **Blok B — Subak Sari (Tengah):** Luas lahan default $16.0\text{ ha}$
3. **Blok C — Subak Merta (Hilir):** Luas lahan default $20.0\text{ ha}$

Klaim kebutuhan air setiap blok $i$ pada periode $t$ dihitung berdasarkan luas lahan ($A_i$), kebutuhan dasar per hektar ($q_{\text{base}}$, default $1.25\text{ L/s/ha}$), dan koefisien fase tanam ($K_{\text{fase}, i}$) yang diinput oleh *Pekaseh* sesuai pola giliran *nyorog*:

$$c_i(t) = A_i \times q_{\text{base}} \times K_{\text{fase}, i}(t)$$

* **Preset Koefisien Fase Tanam ($K_{\text{fase}}$):**
  * `Pengolahan Lahan (Melasah)`: $1.30$
  * `Tanam / Vegetatif Awal`: $1.10$
  * `Generatif / Bunting`: $1.00$
  * `Pematangan Bulir`: $0.75$
  * `Bera / Panen`: $0.20$

### 4.4 Deteksi Defisit & Algoritma *Bankruptcy Rules* (CEA & CEL)
Misalkan $E(t) = Q_{\text{L/s}}(t)$ adalah total debit tersedia dan $C_{\text{total}}(t) = \sum_{i \in N} c_i(t)$ adalah total klaim seluruh blok:

1. **Kondisi Air Cukup ($E(t) \ge C_{\text{total}}(t)$):**
   * Status sistem: `CUKUP`.
   * Alokasi setiap blok memenuhi klaim penuh: $x_i = c_i(t)$.
2. **Kondisi Air Defisit ($E(t) < C_{\text{total}}(t)$):**
   * Status sistem: `DEFISIT`.
   * Backend menjalankan dua algoritma *Bankruptcy Rules* secara paralel menggunakan metode *binary search* / *water-filling* hingga presisi $\epsilon < 10^{-6}$:
   * **Aturan 1 — CEA (*Constrained Equal Awards*):** Menyamakan jatah air yang diterima tiap blok sebesar $\beta$, dibatasi tidak melebihi klaimnya:
     $$x_i^{\text{CEA}} = \min(\beta, c_i), \quad \text{dengan syarat } \sum_{i \in N} \min(\beta, c_i) = E(t)$$
   * **Aturan 2 — CEL (*Constrained Equal Losses*):** Menyamakan besar pengurangan/kerugian air yang ditanggung tiap blok sebesar $\beta$, dengan batas bawah nol:
     $$x_i^{\text{CEL}} = \max(0, c_i - \beta), \quad \text{dengan syarat } \sum_{i \in N} \max(0, c_i - \beta) = E(t)$$
   * Seluruh hasil alokasi ($x_i^{\text{CEA}}$ dan $x_i^{\text{CEL}}$) wajib dikonversi ke satuan **L/s**, **$\text{m}^3/\text{jam}$**, dan **Tektek**.

### 4.5 Evaluasi Keadilan & Keberlanjutan (BPI & BASI)
Untuk menentukan rekomendasi utama antara CEA dan CEL pada tampilan DSS, sistem menghitung *Bankruptcy Power Index* ($BPI_i$) dan *Bankruptcy Allocation Sustainability Index* ($BASI$) berdasarkan riwayat alokasi kumulatif ($SUP_i$) dan alokasi periode berjalan ($v_i = x_i$):

$$BPI_i = \frac{SUP_i \times v_i}{\sum_{j \in N} (SUP_j \times v_j)}$$

$$BASI = \frac{\sigma_{BPI}}{\overline{BPI}}$$

Aturan dengan nilai $BASI$ lebih rendah (menunjukkan distribusi lebih stabil dan berkelanjutan) ditandai sebagai **Rekomendasi Utama DSS**, namun keputusan akhir tetap berada di tangan *Pekaseh* melalui form *override*.

### 4.6 Kontrak REST API & WebSocket

* **REST Endpoints:**
  * `GET /api/state` — Mengambil *snapshot* lengkap sistem terkini (elevasi $H$, debit $Q$, status link LoRa, data blok & fase tanam, hasil kalkulasi CEA/CEL, nilai BPI/BASI, dan skenario aktif terpilih).
  * `POST /api/simulation/water-level` — Menerima `{ "height_cm": number }` dari Web 3D. Jika `SIMULATION_MODE=chirpstack`, meneruskan payload biner ke LWN-Simulator; jika `loopback`, langsung memproses kalkulasi DSS.
  * `POST /api/telemetry/uplink` — Endpoint standar **ChirpStack HTTP Integration** (menerima JSON event uplink dari ChirpStack v4, mengekstrak `object.water_level_cm`, `rxInfo[0].rssi`, `rxInfo[0].snr`, dan `txInfo.frequency`).
  * `PUT /api/blocks/phase` — Memperbarui fase tanam dan koefisien $K_{\text{fase}}$ suatu blok beserta nama penanggung jawab dan tanggal berlaku, lalu mencatatnya ke tabel Audit Log.
  * `POST /api/dss/decision` — Menyimpan keputusan skenario yang dipilih *Pekaseh* saat *Sangkepan* (`CEA`, `CEL`, atau `MANUAL_OVERRIDE`) beserta catatan musyawarah ke Audit Log, lalu menyiarkan pembaruan pembagian air ke Web 3D.
  * `GET /api/logs` — Mengambil riwayat log telemetri debit, perubahan fase tanam, dan catatan keputusan *Sangkepan*.
* **WebSocket Broadcast (`ws://localhost:3001/ws`):**
  * Setiap perubahan data telemetri, perubahan fase tanam, atau pemilihan skenario DSS langsung di-broadcast dengan payload `{ "type": "STATE_UPDATED", "payload": <FullSystemState> }` ke `frontend-3d` dan `frontend-dss`.

---

## 5. Spesifikasi Modul 3: Web Interaktif 3D (`frontend-3d/`)

### 5.1 Stack Teknologi & Estetika Visual
* **Framework:** React + Vite + Three.js (`@react-three/fiber` + `@react-three/drei` atau Vanilla Three.js modular).
* **Port Default:** `5173`.
* **Gaya Visual:** *Stylized Isometric / Low-Poly Diorama* (terinspirasi ilustrasi arsitektur pada Bab 3 proposal) dengan pencahayaan siang hari tropis Bali, langit cerah, permukaan air beranimasi riak gelombang, dan antarmuka HUD mengambang (*floating game-like HUD*).

### 5.2 Sistem Navigasi *Chunk* (Bergaya Gim)
Terdapat bilah navigasi bawah/samping berisi tombol perpindahan *chunk* yang menggerakkan posisi kamera dan target fokus secara mulus (*smooth camera interpolation*):

1. **Chunk 1: Tembuku Penyahcah & End-Node Sensor (Chunk Utama)**
   * **Objek 3D:** Struktur bendung ambang lebar (*Tembuku Penyahcah*) dari pasangan batu kali, saluran air hulu dan hilir, petak sawah hijau di kanan-kiri saluran, tiang besi penyangga perangkat IoT tepat di atas aliran hulu ambang, dan kotak kontrol bersurya.
   * **Interaktivitas Simulasi Air:** Panel HUD menyediakan **Slider Tinggi Muka Air ($H$)** dari `0 cm` hingga `80 cm` (serta tombol preset cepat: *Surut / Defisit `12 cm`*, *Normal `28 cm`*, *Melimpah `45 cm`*). Saat slider digeser:
     * Ketinggian permukaan air 3D di hulu ambang naik/turun secara *real-time*.
     * Pancaran gelombang ultrasonik kerucut transparan dari sensor JSN-SR04T ke permukaan air menyesuaikan jarak pantulnya.
     * Muncul efek visual gelombang sinyal radio LoRa (cincin cyan/biru) memancar dari antena node menuju arah Chunk Gateway saat paket dikirim.
2. **Chunk 2: Gateway LoRaWAN AS923-2 & Server Aplikasi**
   * **Objek 3D:** Bangunan bale/pos pengawas Subak tempat pemasangan unit **Gateway LoRaWAN AS923-2** (dengan antena omnidireksional) yang terhubung ke unit **Server Pengolah Data** (rak server mini dengan indikator LED berkedip saat menerima uplink dari node dan meneruskannya ke DSS).
   * **HUD Info:** Menampilkan status paket terakhir diterima (Frekuensi `923.2 MHz`, RSSI, SNR, dan status konversi debit $Q$).
3. **Chunk 3: Distribusi Blok Subak (Hulu, Tengah, Hilir)**
   * **Objek 3D:** Tiga petak terasering Subak yang mewakili **Blok A (Subak Anyar - Hulu)**, **Blok B (Subak Sari - Tengah)**, dan **Blok C (Subak Merta - Hilir)** lengkap dengan pintu pembagi air (*tembuku* cabang) dan saluran tersier ke masing-masing blok.
   * **Sinkronisasi Real-Time dari DSS:** Bukaan pintu air dan volume aliran air yang masuk ke tiap blok di 3D berubah otomatis mengikuti keputusan alokasi aktif dari Dashboard DSS (baik skenario CEA, CEL, maupun kondisi Cukup) lengkap dengan label 3D mengambang menampilkan jatah dalam satuan **Tektek** dan **L/s**.

### 5.3 Fitur Inspeksi Komponen (*Zoom In/Out* & *Exploded View*)
* Pengguna dapat melakukan **Zoom In, Zoom Out, dan Orbit (rotasi $360^\circ$)** pada setiap *chunk* menggunakan mouse/trackpad maupun tombol kontrol zoom di layar.
* Pada **Chunk 1**, tersedia tombol khusus **`[ Inspect Perangkat End-Node ]`**:
  * Kamera melakukan *zoom-in* dekat ke unit sensor di atas *Tembuku Penyahcah*.
  * Tersedia toggle **`[ Exploded View ]`** yang memisahkan rakitan perangkat keras secara animatif sesuai Gambar 3.2 proposal, menampilkan 7 komponen internal yang dapat diklik untuk memunculkan kartu spesifikasi teknis:
    1. **Panel Surya 6V 10 WP** (Catu daya mandiri siang hari)
    2. **Casing Pelindung Tahan Cuaca (IP65)**
    3. **Mikrokontroler ESP32** (Pemroses lokal dengan mode *deep sleep*)
    4. **Modul Transceiver LoRa AS923-2 (RFM95)** (Komunikasi jarak jauh hemat daya)
    5. **Baterai Li-ion 18650** (Penyimpanan daya cadangan malam/mendung)
    6. **Solar Charge Controller** (Manajemen pengisian daya baterai)
    7. **Sensor Ultrasonik Nirkontak Tahan Air (JSN-SR04T)** (Terpasang di bagian bawah casing menghadap permukaan air)

---

## 6. Spesifikasi Modul 4: Dashboard Web DSS SubakSense (`frontend-dss/`)

### 6.1 Stack Teknologi & Desain Antarmuka
* **Framework:** React + Vite + Tailwind CSS + Lucide Icons + Recharts.
* **Port Default:** `5174`.
* **Identitas Visual:** Mengacu pada prototipe *SubakSense* (Gambar 3.5 proposal) dengan palet warna hijau-zamrud dan biru-air yang bersih, tipografi mudah dibaca oleh pengurus Subak (*Pekaseh*), serta indikator status *Real-Time* (*Live* / *Terputus*).
* **Catatan Konsistensi Metodologi (Wajib):** Seluruh label pada antarmuka harus mencerminkan metodologi deterministik proposal (gunakan istilah **"Status Mesin DSS"** dan **"Rekomendasi Alokasi (Bankruptcy Rules)"**, **bukan** "AI" atau "Analisis AI").

### 6.2 Struktur 5 Halaman Utama (Sesuai *Information Architecture* Gambar 3.4)

1. **Halaman 1: Kondisi Air (Telemetri)**
   * 4 Kartu Metrik Utama: **Tinggi Muka Air ($H$)** ($\text{cm}$), **Debit Air Saat Ini ($Q$)** ($\text{L/s}$ & $\text{m}^3/\text{jam}$), **Ketersediaan Air dalam Tektek**, dan **Status Mesin DSS & Jaringan LoRa** (Normal/Putus).
   * Grafik garis ganda *real-time* (Elevasi Muka Air vs Debit Air) dengan filter rentang waktu.
   * Ringkasan status kecukupan air per blok (Blok A, Blok B, Blok C).
2. **Halaman 2: Fase Tanam (Parameter)**
   * Tabel manajemen parameter tiap blok Subak yang menampilkan: Nama Blok, Luas Lahan ($\text{ha}$), Fase Tanam Aktif, Nilai Koefisien $K_{\text{fase}}$, Klaim Kebutuhan ($c_i$ dalam $\text{L/s}$ & $\text{tektek}$), Tanggal Berlaku, dan Penanggung Jawab.
   * Form pembaruan fase tanam per blok (Dropdown pemilihan fase tanam sesuai siklus *nyorog*, input nama petugas/penanggung jawab, dan tombol simpan yang langsung memicu kalkulasi ulang DSS).
3. **Halaman 3: Skenario Alokasi (DSS)**
   * Panel perbandingan kondisi agregat: **Total Klaim Kebutuhan ($C_{\text{total}}$)** vs **Debit Tersedia ($E(t)$)** serta lencana status besar (**`CUKUP`** hijau atau **`DEFISIT AIR`** merah/amber).
   * **Komparasi Berdampingan (Side-by-Side) CEA vs CEL:**
     * Tabel **CEA (*Constrained Equal Awards*)**: Menampilkan Klaim, Jatah Air ($\text{L/s}$), Jatah Air (**Tektek**), dan Tingkat Pemenuhan ($\%$) per blok.
     * Tabel **CEL (*Constrained Equal Losses*)**: Menampilkan Klaim, Pengurangan ($\text{L/s}$), Jatah Air ($\text{L/s}$), dan Jatah Air (**Tektek**) per blok.
     * Indikator indeks **BPI** per blok dan skor **BASI** masing-masing aturan, disertai kartu **Rekomendasi Utama DSS** (menyoroti aturan dengan skor BASI terendah).
   * **Form Keputusan Sangkepan & Override:** Pilihan radio (`Gunakan Rekomendasi CEA`, `Gunakan Rekomendasi CEL`, atau `Penyesuaian Manual / Override`), kolom teks wajib untuk **Catatan Alasan Musyawarah Sangkepan**, input nama *Pekaseh*, dan tombol **`[ Terapkan & Simpan Keputusan ]`**.
4. **Halaman 4: Rujukan Awig-Awig**
   * Halaman baca (*read-only*) berisi ringkasan pasal-pasal *Awig-Awig* Subak yang relevan dengan tata kelola air (aturan *ayahan*, satuan *tektek*, giliran *nyorog* hulu-tengah-hilir saat musim kemarau/defisit, dan mekanisme keputusan *Sangkepan*) beserta tanggal pengesahan dokumen sebagai rujukan normatif saat musyawarah.
5. **Halaman 5: Riwayat (Audit Log)**
   * Tiga tab/filter riwayat yang dapat diaudit:
     1. *Log Telemetri Debit Air* (timestamp, nilai $H$, nilai $Q$, status defisit).
     2. *Riwayat Perubahan Fase Tanam* (timestamp, blok, perubahan $K_{\text{fase}}$, penanggung jawab).
     3. *Catatan Keputusan Sangkepan* (timestamp, debit saat keputusan diambil, aturan yang dipilih CEA/CEL/Override, rincian alokasi tektek, alasan musyawarah, dan nama *Pekaseh*).

---

## 7. Struktur Direktori Repositori yang Diharapkan

AI Coding Agent harus menghasilkan struktur proyek yang terorganisir rapi sebagai berikut:

```text
subaksense-platform/
├── codec/
│   └── chirpstack_codec.js        # Skrip decodeUplink() untuk ChirpStack v4
├── backend/
│   ├── src/
│   │   ├── server.ts              # Entry point Express + WebSocket Server
│   │   ├── mathEngine.ts          # Rumus ambang lebar, CEA, CEL, BPI, BASI, Tektek
│   │   ├── chirpstackBridge.ts    # Integrasi ke LWN-Simulator WS & ChirpStack Webhook
│   │   └── db.ts                  # Inisialisasi SQLite & seed data 3 blok Subak + Awig-Awig
│   ├── .env.example
│   └── package.json
├── frontend-3d/
│   ├── src/
│   │   ├── components/
│   │   │   ├── ChunkTembuku.tsx   # Diorama 3D Tembuku Penyahcah + End-Node + Exploded View
│   │   │   ├── ChunkGateway.tsx   # Diorama 3D Gateway LoRaWAN AS923-2 & Server
│   │   │   ├── ChunkSubak.tsx     # Diorama 3D 3 Blok Sawah + Distribusi Pintu Air Tektek
│   │   │   └── HudOverlay.tsx     # Navigasi chunk, slider tinggi air H, inspector panel
│   │   └── App.tsx
│   └── package.json
├── frontend-dss/
│   ├── src/
│   │   ├── pages/
│   │   │   ├── WaterCondition.tsx # Halaman 1: Kondisi Air (Telemetri)
│   │   │   ├── PlantingPhase.tsx  # Halaman 2: Fase Tanam (Parameter)
│   │   │   ├── AllocationDss.tsx  # Halaman 3: Skenario Alokasi (CEA vs CEL & Override)
│   │   │   ├── AwigAwigRef.tsx    # Halaman 4: Rujukan Awig-Awig
│   │   │   └── AuditHistory.tsx   # Halaman 5: Riwayat (Audit Log)
│   │   └── App.tsx
│   └── package.json
├── package.json                   # Root script (npm run dev untuk menjalankan semua service)
└── TESTING_GUIDE.md               # Panduan singkat pengujian end-to-end untuk User
```

---

## 8. Kriteria Penerimaan & Skenario Pengujian User (Acceptance Criteria)

Aplikasi dinyatakan selesai dan siap diuji oleh User apabila memenuhi seluruh skenario uji berikut:

1. **Uji Mode Loopback (Tanpa Simulator Eksternal):**
   * User menjalankan satu perintah `npm run dev` di root folder.
   * Web 3D (`localhost:5173`) dan Web Dashboard DSS (`localhost:5174`) terbuka tanpa error.
   * User menggeser slider tinggi muka air di Chunk 1 Web 3D dari `35 cm` (status `CUKUP`) turun ke `12 cm` (status `DEFISIT`).
   * Dalam waktu $< 1$ detik, Dashboard DSS memperbarui grafik, menampilkan status `DEFISIT`, dan menyajikan tabel komparasi CEA vs CEL dalam satuan **tektek** dengan jumlah total alokasi blok tepat sama dengan debit tersedia $E(t)$.
2. **Uji Integrasi ChirpStack v4 + LWN-Simulator (`SIMULATION_MODE=chirpstack`):**
   * User menyalakan container ChirpStack v4 + LWN-Simulator dan menempelkan isi `codec/chirpstack_codec.js` ke ChirpStack UI.
   * User menggeser slider tinggi muka air di Web 3D $\rightarrow$ frame uplink muncul pada tab *Live LoRaWAN Frames* di ChirpStack UI $\rightarrow$ ChirpStack memanggil webhook backend $\rightarrow$ Dashboard DSS dan visualisasi aliran blok di Chunk 3 Web 3D terbarui secara otomatis.
3. **Uji Inspeksi 3D & Keputusan Sangkepan:**
   * User dapat berpindah antar ketiga *chunk* menggunakan tombol navigasi, melakukan *zoom in/out*, dan mengaktifkan *Exploded View* pada End-Node untuk melihat 7 komponen internal.
   * User memilih skenario **CEL** pada halaman Skenario Alokasi di Dashboard DSS, mengisi catatan *Sangkepan*, dan menekan simpan $\rightarrow$ catatan muncul di halaman **Riwayat (Audit Log)** dan proporsi aliran air di **Chunk 3 Web 3D** berubah menyesuaikan alokasi CEL.