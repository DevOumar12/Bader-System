'use client';

import React, { useEffect, useState } from 'react';
import { BellRing, MessageCircle, Mail } from 'lucide-react';
import { useLanguage } from '@/components/LanguageProvider';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { demoStore } from '@/lib/demo-store';
import type { NotificationLog } from '@/lib/types';

export default function LogsPage() {
  const { t } = useLanguage();
  const [logs, setLogs] = useState<NotificationLog[]>([]);

  useEffect(() => {
    async function load() {
      const supabase = getSupabaseBrowserClient();
      if (!supabase) {
        setLogs(demoStore.getLogs());
        return;
      }
      const { data } = await supabase
        .from('notification_logs')
        .select('*, pilgrims(first_name, last_name, passport_number)')
        .order('sent_at', { ascending: false })
        .limit(100);
      setLogs((data as NotificationLog[]) || []);
    }
    load();
  }, []);

  const waCount = logs.filter((l) => l.channel === 'whatsapp').length;
  const emailCount = logs.filter((l) => l.channel === 'email').length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-[#0B1F3A]">{t.logs.title}</h1>
        <p className="text-sm text-slate-500 mt-1">{t.logs.subtitle}</p>
      </div>

      <div className="grid grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <div className="text-xs text-slate-500">{t.logs.totalSent}</div>
            <div className="text-2xl font-extrabold text-[#0B1F3A] mt-1">{logs.length}</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[#0B1F3A] text-[#E5C158] flex items-center justify-center">
            <BellRing className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <div className="text-xs text-slate-500">{t.logs.whatsappCount}</div>
            <div className="text-2xl font-extrabold text-emerald-700 mt-1">{waCount}</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center">
            <MessageCircle className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <div className="text-xs text-slate-500">{t.logs.emailCount}</div>
            <div className="text-2xl font-extrabold text-[#7A1C2E] mt-1">{emailCount}</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[#7A1C2E] text-[#E5C158] flex items-center justify-center">
            <Mail className="w-5 h-5" />
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        {logs.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">{t.logs.noLogs}</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-slate-500 text-xs">
                <tr>
                  <th className="py-3 px-4 text-start">{t.logs.pilgrim}</th>
                  <th className="py-3 px-4 text-start">{t.logs.channel}</th>
                  <th className="py-3 px-4 text-start">{t.logs.recipient}</th>
                  <th className="py-3 px-4 text-start">{t.logs.status}</th>
                  <th className="py-3 px-4 text-start">{t.logs.sentAt}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-semibold text-[#0B1F3A]">
                      {log.pilgrims
                        ? `${log.pilgrims.first_name} ${log.pilgrims.last_name} (${log.pilgrims.passport_number})`
                        : log.pilgrim_id}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold ${
                          log.channel === 'whatsapp'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-[#0B1F3A]/10 text-[#0B1F3A]'
                        }`}
                      >
                        {log.channel === 'whatsapp' ? 'WhatsApp' : 'Brevo Email'}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-700">{log.recipient}</td>
                    <td className="py-3 px-4">
                      <span
                        className={`text-xs font-bold ${
                          log.status === 'sent' ? 'text-emerald-600' : 'text-red-600'
                        }`}
                      >
                        {log.status.toUpperCase()}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-500">
                      {new Date(log.sent_at).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
