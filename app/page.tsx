"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase, type SupabaseEntryRow, type SupabaseSessionRow } from "../lib/supabase";

type Level = "understood" | "unsure" | "needHelp";
type Session = { id: string; subject: string; unit: string; date: string; active: boolean };
type Entry = { id: string; sessionId: string; student: string; summary: string; level: Level; submittedAt: string };

const subjects = ["수학", "국어", "과학", "사회", "영어"];
const levelMeta: Record<Level, { label: string; emoji: string; className: string }> = {
  understood: { label: "이해했어요", emoji: "●", className: "green" },
  unsure: { label: "애매해요", emoji: "◐", className: "yellow" },
  needHelp: { label: "도움이 필요해요", emoji: "○", className: "red" },
};

const today = new Date().toISOString().slice(0, 10);
const initialSessions: Session[] = [
  { id: "s1", subject: "수학", unit: "분수의 나눗셈", date: today, active: true },
  { id: "s2", subject: "국어", unit: "주장과 근거", date: today, active: false },
];
const initialEntries: Entry[] = [
  { id: "e1", sessionId: "s1", student: "민준", summary: "분수 나눗셈은 역수를 곱하면 된다.\n약분하는 방법을 배웠다.\n문제를 풀 때 단위를 확인해야 한다.", level: "understood", submittedAt: "14:58" },
  { id: "e2", sessionId: "s1", student: "지우", summary: "역수 개념이 헷갈렸다.\n분모와 분자를 바꾸는 것은 알겠다.\n큰 수 문제는 조금 더 연습하고 싶다.", level: "unsure", submittedAt: "14:59" },
  { id: "e3", sessionId: "s1", student: "서연", summary: "문제를 풀 때 계산 순서를 배웠다.\n약분은 할 수 있다.\n응용 문제는 도움이 필요하다.", level: "needHelp", submittedAt: "15:00" },
];

function readStorage<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try { return JSON.parse(localStorage.getItem(key) || "null") ?? fallback; } catch { return fallback; }
}

function toSession(row: SupabaseSessionRow): Session {
  return { id: row.id, subject: row.subject, unit: row.unit, date: row.date, active: row.active };
}

function toEntry(row: SupabaseEntryRow): Entry {
  return { id: row.id, sessionId: row.session_id, student: row.student, summary: row.summary, level: row.level, submittedAt: row.submitted_at };
}

export default function Home() {
  const [mode, setMode] = useState<"student" | "teacher">("student");
  const [sessions, setSessions] = useState<Session[]>(initialSessions);
  const [entries, setEntries] = useState<Entry[]>(initialEntries);
  const [syncStatus, setSyncStatus] = useState<"connected" | "local" | "error">(supabase ? "connected" : "local");

  useEffect(() => {
    setSessions(readStorage("learning-sessions", initialSessions));
    setEntries(readStorage("learning-entries", initialEntries));
    if (!supabase) return;
    Promise.all([
      supabase.from("learning_sessions").select("id, subject, unit, date, active").order("created_at", { ascending: false }),
      supabase.from("learning_entries").select("id, session_id, student, summary, level, submitted_at").order("created_at", { ascending: false }),
    ]).then(([sessionResult, entryResult]) => {
      if (sessionResult.error || entryResult.error) throw sessionResult.error || entryResult.error;
      if (sessionResult.data?.length) setSessions(sessionResult.data.map(toSession));
      if (entryResult.data?.length) setEntries(entryResult.data.map(toEntry));
      setSyncStatus("connected");
    }).catch(() => setSyncStatus("error"));
  }, []);
  useEffect(() => { localStorage.setItem("learning-sessions", JSON.stringify(sessions)); }, [sessions]);
  useEffect(() => { localStorage.setItem("learning-entries", JSON.stringify(entries)); }, [entries]);

  const activeSession = sessions.find((session) => session.active && session.date === today) || sessions.find((session) => session.active);

  return (
    <main className="app-shell">
      <header className="topbar">
        <div className="brand"><span className="brand-mark">배</span><div><strong>오늘의 배움 기록</strong><small>수업 끝 3분, 배움을 오래 남겨요</small></div></div>
        <div className="mode-switch" role="tablist" aria-label="사용자 모드">
          <button className={mode === "student" ? "selected" : ""} onClick={() => setMode("student")}>학생 화면</button>
          <button className={mode === "teacher" ? "selected" : ""} onClick={() => setMode("teacher")}>교사 대시보드</button>
        </div>
        <span className={`sync-indicator ${syncStatus}`} title={syncStatus === "connected" ? "Supabase에 연결됨" : "브라우저 저장소 사용 중"}>{syncStatus === "connected" ? "● Supabase 연결됨" : syncStatus === "error" ? "● 로컬 저장 모드" : "● 로컬 저장 모드"}</span>
      </header>
      {mode === "student" ? <StudentView activeSession={activeSession} onSubmit={async (entry) => { setEntries((old) => [entry, ...old]); if (supabase) { const { error } = await supabase.from("learning_entries").insert({ id: entry.id, session_id: entry.sessionId, student: entry.student, summary: entry.summary, level: entry.level, submitted_at: entry.submittedAt }); if (error) setSyncStatus("error"); } }} /> : <TeacherView sessions={sessions} entries={entries} onActivate={async (session) => { setSessions((old) => old.map((item) => ({ ...item, active: item.id === session.id }))); if (supabase) { const { error: resetError } = await supabase.from("learning_sessions").update({ active: false }).neq("id", session.id); const { error } = await supabase.from("learning_sessions").update({ active: true }).eq("id", session.id); if (resetError || error) setSyncStatus("error"); } }} onAdd={async (session) => { setSessions((old) => [session, ...old.map((item) => ({ ...item, active: false }))]); if (supabase) { const { error: resetError } = await supabase.from("learning_sessions").update({ active: false }).neq("id", session.id); const { error } = await supabase.from("learning_sessions").insert({ id: session.id, subject: session.subject, unit: session.unit, date: session.date, active: true }); if (resetError || error) setSyncStatus("error"); } }} />}
      <footer>오늘의 배움 기록 · 우리 반의 이해를 함께 살펴봐요</footer>
    </main>
  );
}

function StudentView({ activeSession, onSubmit }: { activeSession?: Session; onSubmit: (entry: Entry) => void }) {
  const [student, setStudent] = useState("");
  const [summary, setSummary] = useState("");
  const [level, setLevel] = useState<Level | "">("");
  const [submitted, setSubmitted] = useState(false);
  const canSubmit = Boolean(activeSession && student.trim() && summary.trim() && level);

  function submit() {
    if (!activeSession || !level || !canSubmit) return;
    onSubmit({ id: crypto.randomUUID(), sessionId: activeSession.id, student: student.trim(), summary: summary.trim(), level, submittedAt: new Date().toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" }) });
    setSubmitted(true);
  }
  if (submitted) return <section className="student-wrap"><div className="success-card"><div className="success-icon">✓</div><p className="eyebrow">제출 완료</p><h1>오늘의 배움 기록이<br />잘 남겨졌어요.</h1><p>선생님이 우리 반의 배움을 확인할 수 있어요.</p><button className="primary" onClick={() => { setSummary(""); setLevel(""); setSubmitted(false); }}>새 기록 작성하기</button></div></section>;
  return <section className="student-wrap"><div className="student-card">
    <div className="date-row"><span>{new Date().toLocaleDateString("ko-KR", { year: "numeric", month: "long", day: "numeric", weekday: "long" })}</span><span className="live-dot">● 오늘 수업</span></div>
    <p className="eyebrow">수업 후 3분 기록</p><h1>오늘의 배움 정리</h1><p className="subtitle">오늘 배운 내용을 세 줄로 적어 봐요.</p>
    <label>내 이름<input value={student} onChange={(e) => setStudent(e.target.value)} placeholder="이름을 입력해 주세요" /></label>
    <label>오늘의 과목<select value={activeSession?.subject || ""} disabled><option>{activeSession?.subject || "오늘 수업이 아직 열리지 않았어요"}</option></select></label>
    {activeSession ? <div className="unit-banner"><span>오늘의 단원</span><strong>{activeSession.unit}</strong><small>선생님이 지정한 단원이에요</small></div> : <div className="empty-state">선생님이 오늘 수업을 아직 준비하지 않았어요.</div>}
    <label>오늘 배운 내용을 3줄로 적어 봐요<textarea value={summary} onChange={(e) => setSummary(e.target.value)} placeholder={"1.\n2.\n3."} rows={5} /></label>
    <fieldset><legend>오늘 수업, 얼마나 이해했나요?</legend><div className="level-grid">{(Object.keys(levelMeta) as Level[]).map((key) => <button type="button" key={key} className={`level ${level === key ? `active ${levelMeta[key].className}` : ""}`} onClick={() => setLevel(key)}><span>{levelMeta[key].emoji}</span>{levelMeta[key].label}</button>)}</div></fieldset>
    <button className="primary wide" disabled={!canSubmit} onClick={submit}>제출하기 <span>→</span></button>
  </div></section>;
}

function TeacherView({ sessions, entries, onActivate, onAdd }: { sessions: Session[]; entries: Entry[]; onActivate: (session: Session) => void; onAdd: (session: Session) => void }) {
  const [tab, setTab] = useState<"overview" | "heatmap">("overview");
  const [subject, setSubject] = useState("수학");
  const [showForm, setShowForm] = useState(false);
  const [unit, setUnit] = useState("");
  const current = sessions.find((s) => s.active && s.subject === subject) || sessions.find((s) => s.subject === subject);
  const currentEntries = entries.filter((entry) => entry.sessionId === current?.id);
  const counts = useMemo(() => ({ understood: currentEntries.filter((e) => e.level === "understood").length, unsure: currentEntries.filter((e) => e.level === "unsure").length, needHelp: currentEntries.filter((e) => e.level === "needHelp").length }), [currentEntries]);
  function createSession() { if (!unit.trim()) return; onAdd({ id: crypto.randomUUID(), subject, unit: unit.trim(), date: today, active: true }); setUnit(""); setShowForm(false); }
  return <section className="dashboard"><div className="dashboard-head"><div><p className="eyebrow">교사 전용 화면</p><h1>5학년 2반 대시보드</h1><p className="subtitle">오늘 우리 반의 배움을 확인하고 다음 수업을 준비해요.</p></div><div className="teacher-badge">🔒 교사 전용</div></div>
    <div className="control-row"><select value={subject} onChange={(e) => setSubject(e.target.value)}>{subjects.map((item) => <option key={item}>{item}</option>)}</select><button className="outline" onClick={() => setShowForm((v) => !v)}>＋ 수업 단원 지정</button><button className="outline muted">↧ 기록 다운로드</button></div>
    {showForm && <div className="session-form"><div><strong>새 수업 열기</strong><span>학생 화면에 이 단원이 자동으로 표시됩니다.</span></div><input value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="예: 분수의 나눗셈" /><button className="primary" onClick={createSession}>수업 열기</button></div>}
    <div className="current-session"><span className="status-pill">● 진행 중</span><div><small>오늘의 수업 · {current?.subject || subject}</small><strong>{current?.unit || "지정된 수업이 없습니다"}</strong></div>{current && <button className="text-button" onClick={() => onActivate(current)}>학생 화면에 표시 중</button>}</div>
    <div className="tab-row"><button className={tab === "overview" ? "active" : ""} onClick={() => setTab("overview")}>오늘의 정리 <span>{currentEntries.length}</span></button><button className={tab === "heatmap" ? "active" : ""} onClick={() => setTab("heatmap")}>단원별 이해도</button></div>
    {tab === "overview" ? <><div className="stats"><div><span>제출 학생</span><strong>{currentEntries.length}<small>명</small></strong></div><div><span>이해했어요</span><strong className="green-text">{counts.understood}<small>명</small></strong></div><div><span>도움이 필요해요</span><strong className="red-text">{counts.needHelp}<small>명</small></strong></div></div><div className="entry-grid">{currentEntries.map((entry) => <article className="entry-card" key={entry.id}><div className="entry-top"><strong>{entry.student}</strong><span className={`level-tag ${levelMeta[entry.level].className}`}>{levelMeta[entry.level].emoji} {levelMeta[entry.level].label}</span></div><p>{entry.summary}</p><small>{entry.submittedAt} 제출</small></article>)}</div></> : <Heatmap entries={currentEntries} unit={current?.unit || "단원"} />}
  </section>;
}

function Heatmap({ entries, unit }: { entries: Entry[]; unit: string }) {
  return <div className="heatmap-card"><div className="heatmap-title"><div><h2>단원별 이해도</h2><p>색이 진할수록 보충 학습이 필요해요.</p></div><span className="legend"><i className="green" /> 이해했어요 <i className="yellow" /> 애매해요 <i className="red" /> 도움이 필요해요</span></div><div className="table-wrap"><table><thead><tr><th>학생</th><th>{unit}</th></tr></thead><tbody>{entries.map((entry) => <tr key={entry.id}><td>{entry.student}</td><td><span className={`heat-cell ${levelMeta[entry.level].className}`}>{levelMeta[entry.level].emoji} {levelMeta[entry.level].label}</span></td></tr>)}</tbody></table></div>{entries.length === 0 && <div className="empty-state">아직 제출된 기록이 없어요.</div>}</div>;
}
