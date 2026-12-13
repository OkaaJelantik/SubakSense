import { useEffect, useState } from 'react';
import { BookOpen, Calendar } from 'lucide-react';
import { AwigAwigArticle } from '../types';

interface AwigAwigRefProps {
  backendUrl: string;
}

export function AwigAwigRef({ backendUrl }: AwigAwigRefProps) {
  const [articles, setArticles] = useState<AwigAwigArticle[]>([]);

  useEffect(() => {
    fetch(`${backendUrl}/api/awig-awig`)
      .then((r) => r.json())
      .then((d: { articles?: AwigAwigArticle[] }) => setArticles(d.articles ?? []))
      .catch(() => {});
  }, [backendUrl]);

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
        <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
          <BookOpen className="w-5 h-5 text-emerald-600" />
          Rujukan Normatif Awig-Awig Tata Kelola Air Subak
        </h2>
        <p className="text-xs text-slate-500 mt-1">
          Dokumen baca (read-only) sebagai landasan adat dalam musyawarah Sangkepan pembagian Tektek.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4">
        {articles.map((art) => (
          <article
            key={art.id}
            className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm hover:border-emerald-300 transition"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-lg text-xs font-bold bg-emerald-100 text-emerald-800">
                  {art.pasal}
                </span>
                <span className="px-2.5 py-0.5 rounded-lg text-xs font-medium bg-sky-50 text-sky-700 border border-sky-200">
                  {art.category}
                </span>
              </div>
              <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                <Calendar className="w-3.5 h-3.5" />
                Disahkan: {art.ratifiedDate}
              </span>
            </div>
            <h3 className="text-sm font-bold text-slate-900">{art.title}</h3>
            <p className="mt-2 text-sm text-slate-700 leading-relaxed">{art.content}</p>
          </article>
        ))}
      </div>
    </div>
  );
}
