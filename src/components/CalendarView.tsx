import { useMemo, useState } from 'react';
import { Calendar as CalendarIcon, Clock, Send } from 'lucide-react';
import type { PostItem } from '../types';

interface CalendarViewProps {
  businessName: string;
  posts: PostItem[];
  onReschedulePost: (post: PostItem, date: string, time: string) => Promise<void>;
  onNavigateDashboard: () => void;
}

const WEEKDAYS_ES = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

export function CalendarView({
  businessName,
  posts,
  onReschedulePost,
  onNavigateDashboard,
}: CalendarViewProps) {
  const uniqueDates = useMemo(() => {
    const set = new Set(posts.map((p) => p.scheduledDate).filter(Boolean));
    return Array.from(set).sort();
  }, [posts]);

  const [selectedDate, setSelectedDate] = useState<string>(uniqueDates[0] || '2026-11-24');
  const [editingSlotPost, setEditingSlotPost] = useState<PostItem | null>(null);
  const [newDate, setNewDate] = useState('');
  const [newTime, setNewTime] = useState('');

  const activeDate = uniqueDates.includes(selectedDate)
    ? selectedDate
    : uniqueDates[0] || selectedDate;

  const dayPosts = posts.filter((p) => p.scheduledDate === activeDate);

  // Construimos calendario de 4 semanas desde la primera fecha
  const calendarDays = useMemo(() => {
    const first = uniqueDates[0] ? new Date(`${uniqueDates[0]}T12:00:00`) : new Date('2026-11-24T12:00:00');
    const dayOfWeek = (first.getDay() + 6) % 7; // Lunes = 0
    const monday = new Date(first);
    monday.setDate(first.getDate() - dayOfWeek);

    return Array.from({ length: 28 }, (_, i) => {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      const iso = d.toISOString().slice(0, 10);
      return {
        iso,
        dayNumber: d.getDate(),
        monthShort: d.toLocaleDateString('es-ES', { month: 'short' }),
        posts: posts.filter((p) => p.scheduledDate === iso),
      };
    });
  }, [posts, uniqueDates]);

  function openReschedule(p: PostItem) {
    setEditingSlotPost(p);
    setNewDate(p.scheduledDate);
    setNewTime(p.scheduledTime || '10:30');
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 pb-28 md:pb-12 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Calendario editorial · {businessName}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 mt-0.5">
            Planificación de las 20 publicaciones
          </h1>
        </div>
        <button
          type="button"
          onClick={onNavigateDashboard}
          className="min-h-[48px] px-5 py-3 rounded-xl bg-blue-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-blue-800 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Send className="w-4 h-4" aria-hidden="true" />
          Ir al panel de publicación
        </button>
      </div>

      {/* Selector horizontal móvil de fechas activas */}
      <div className="lg:hidden space-y-4">
        <div className="flex gap-2 overflow-x-auto pb-2">
          {uniqueDates.map((d) => {
            const parsed = new Date(`${d}T12:00:00`);
            const count = posts.filter((p) => p.scheduledDate === d).length;
            const isSelected = d === activeDate;
            return (
              <button
                key={d}
                type="button"
                onClick={() => setSelectedDate(d)}
                className={`min-h-[56px] min-w-[74px] px-3 py-2 rounded-xl border text-center shrink-0 cursor-pointer transition-colors ${
                  isSelected
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-800 border-slate-200'
                }`}
              >
                <div className="text-[11px] uppercase opacity-75">
                  {parsed.toLocaleDateString('es-ES', { weekday: 'short' })}
                </div>
                <div className="text-sm font-bold tabular-nums">
                  {parsed.getDate()}/{parsed.getMonth() + 1}
                </div>
                <div className="text-[10px] opacity-75 tabular-nums">{count} pzs</div>
              </button>
            );
          })}
        </div>

        <div className="space-y-3">
          <h2 className="text-sm font-semibold text-slate-700">
            Día seleccionado: {activeDate}
          </h2>
          {dayPosts.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-6 text-sm text-slate-500">
              No hay publicaciones asignadas a este día.
            </div>
          ) : (
            dayPosts.map((p) => (
              <div
                key={p.id}
                className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2"
              >
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span className="capitalize font-semibold text-slate-800">
                    {p.platform} · #{p.index}
                  </span>
                  <span className="font-mono tabular-nums">{p.scheduledTime}</span>
                </div>
                <p className="text-sm font-bold text-slate-900">{p.headline}</p>
                <div className="flex items-center justify-between pt-1">
                  <span className="text-xs font-medium text-slate-600 capitalize">
                    Estado: {p.status}
                  </span>
                  <button
                    type="button"
                    onClick={() => openReschedule(p)}
                    className="min-h-[40px] px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-900 cursor-pointer"
                  >
                    Cambiar fecha/hora
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Cuadrícula mensual de 4 semanas en escritorio */}
      <div className="hidden lg:block bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50">
          {WEEKDAYS_ES.map((day) => (
            <div
              key={day}
              className="py-2.5 px-3 text-xs font-semibold text-slate-600 text-center"
            >
              {day}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7 divide-x divide-y divide-slate-200">
          {calendarDays.map((cell) => (
            <div key={cell.iso} className="min-h-[132px] p-2.5 flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-xs text-slate-500 tabular-nums">
                <span className="font-semibold text-slate-800">
                  {cell.dayNumber} {cell.monthShort}
                </span>
                {cell.posts.length > 0 && (
                  <span className="font-mono text-[11px]">{cell.posts.length}</span>
                )}
              </div>

              <div className="space-y-1.5">
                {cell.posts.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => openReschedule(p)}
                    className="w-full text-left p-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 transition-colors cursor-pointer space-y-0.5"
                  >
                    <div className="flex items-center justify-between text-[10px] text-slate-500">
                      <span className="capitalize font-semibold text-slate-700">
                        {p.platform === 'instagram' ? 'IG' : 'FB'} #{p.index}
                      </span>
                      <span className="font-mono tabular-nums">{p.scheduledTime}</span>
                    </div>
                    <p className="text-xs font-medium text-slate-900 truncate">{p.headline}</p>
                    <p
                      className={`text-[10px] font-semibold capitalize ${
                        p.status === 'publicado'
                          ? 'text-emerald-700'
                          : p.status === 'programado'
                            ? 'text-blue-700'
                            : p.status === 'error'
                              ? 'text-red-700'
                              : 'text-slate-500'
                      }`}
                    >
                      {p.status}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Modal de reprogramación */}
      {editingSlotPost && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 p-6 space-y-4">
            <h2 className="text-lg font-bold text-slate-900">
              Reprogramar publicación #{editingSlotPost.index}
            </h2>
            <p className="text-sm text-slate-600">{editingSlotPost.headline}</p>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  <CalendarIcon className="w-3.5 h-3.5 inline mr-1" aria-hidden="true" />
                  Fecha
                </label>
                <input
                  type="date"
                  value={newDate}
                  onChange={(e) => setNewDate(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  <Clock className="w-3.5 h-3.5 inline mr-1" aria-hidden="true" />
                  Hora
                </label>
                <input
                  type="time"
                  value={newTime}
                  onChange={(e) => setNewTime(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 text-sm"
                />
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setEditingSlotPost(null)}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 text-sm font-semibold text-slate-800 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={async () => {
                  await onReschedulePost(editingSlotPost, newDate, newTime);
                  setEditingSlotPost(null);
                }}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-blue-700 text-white text-sm font-semibold hover:bg-blue-800 cursor-pointer"
              >
                Guardar horario
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
