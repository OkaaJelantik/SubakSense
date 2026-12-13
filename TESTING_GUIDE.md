# Panduan Pengujian End-to-End SubakSense

## Prasyarat Infrastruktur
1. **ChirpStack v4 Stack (`./chirpstack/`):**
   - Pastikan container `chirpstack`, `chirpstack-gateway-bridge`, `mosquitto`, `postgres`, dan `redis` berjalan:
     ```bash
     cd chirpstack && podman compose ps
     ```
2. **LWN-Simulator (`./lwn-simulator/src/`):**
   - Binary `./lwn-sim` sudah dikompilasi dengan konfigurasi frekuensi `AS923-2` (`921.4 MHz` & `921.6 MHz`, `RX2 = 921.4 MHz DR 0`), `autoStart: true`, serta dukungan payload `hex:` dan `base64:`.
   - Jalankan `./lwn-sim` di `http://127.0.0.1:8000`.
3. **ChirpStack Payload Codec (`codec/chirpstack_codec.js`):**
   - Salin isi `codec/chirpstack_codec.js` ke Device Profile `dp-tembuku-as923-2` di ChirpStack UI (`http://localhost:8080`).

## Menjalankan Seluruh Aplikasi
Dari root folder `/home/lann/Projects/SubakSense`:
- **Mode Integrasi Penuh (`SIMULATION_MODE=chirpstack`):**
  ```bash
  npm run dev
  ```
- **Mode Uji Cepat Mandiri (`SIMULATION_MODE=loopback`):**
  ```bash
  npm run dev:loopback
  ```

Port layanan:
- Backend DSS & IoT Bridge: `http://localhost:3001` (WebSocket `ws://localhost:3001/ws`)
- Simulasi Interaktif 3D: `http://localhost:5173`
- Dashboard Web DSS: `http://localhost:5174`

## Skenario Uji Fungsional
1. **Uji Telemetri LoRaWAN AS923-2 (Web 3D -> LWN-Sim -> ChirpStack -> MQTT -> DSS):**
   - Buka `http://localhost:5173` dan `http://localhost:5174` secara berdampingan.
   - Pada Chunk 1 (Tembuku Penyahcah), geser slider elevasi muka air dari `42 cm` ke `12 cm` (atau tekan preset **Defisit 12 cm**).
   - Verifikasi payload hex berubah (`00785f`), frame uplink muncul di ChirpStack, status di Dashboard DSS berubah menjadi **`DEFISIT AIR`**, dan tabel komparasi CEA vs CEL memperbarui alokasi dalam satuan **Tektek**.
2. **Uji Inspeksi 3D & Exploded View:**
   - Klik **`Inspect Perangkat End-Node`** lalu aktifkan **`Exploded View (7 Komponen)`** dan klik masing-masing komponen untuk membaca kartu spesifikasi teknis.
   - Pindah ke **Chunk 2 (Gateway & Server)** dan **Chunk 3 (Blok Subak)** lewat bilah navigasi bawah.
3. **Uji Keputusan Sangkepan & Audit Log:**
   - Pada Dashboard DSS halaman **3. Skenario Alokasi (DSS)**, pilih aturan **CEL**, isi catatan musyawarah *Sangkepan* dan nama *Pekaseh*, lalu klik **`Terapkan & Simpan Keputusan`**.
   - Verifikasi alokasi pintu air di **Chunk 3 Web 3D** dan tab **Keputusan Sangkepan** pada halaman **5. Riwayat (Audit Log)** langsung terbarui.
