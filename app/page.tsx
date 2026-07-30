"use client";

import { useEffect, useMemo, useState } from "react";
import * as XLSX from "xlsx";
import {
  supabase,
  type SupabaseEntryRow,
  type SupabaseSessionRow,
} from "../lib/supabase";

type Level = "understood" | "unsure" | "needHelp";
type Session = {
  id: string;
  subject: string;
  unit: string;
  date: string;
  active: boolean;
};
type Entry = {
  id: string;
  sessionId: string;
  student: string;
  subject: string;
  unit: string;
  summary: string;
  level: Level;
  recordedDate: string;
  recordedAt: string;
  submittedAt: string;
};

const subjects = ["수학", "국어", "과학", "사회", "영어"];
const levelMeta: Record<
  Level,
  { label: string; emoji: string; className: string }
> = {
  understood: { label: "이해했어요", emoji: "●", className: "green" },
  unsure: { label: "애매해요", emoji: "◐", className: "yellow" },
  needHelp: { label: "도움이 필요해요", emoji: "○", className: "red" },
};

const today = new Date().toISOString().slice(0, 10);
const initialSessions: Session[] = [
  {
    id: "s1",
    subject: "수학",
    unit: "분수의 나눗셈",
    date: today,
    active: true,
  },
  {
    id: "s2",
    subject: "국어",
    unit: "주장과 근거",
    date: today,
    active: true,
  },
  {
    id: "s3",
    subject: "과학",
    unit: "우리 몸의 구조와 기능",
    date: today,
    active: true,
  },
  {
    id: "s4",
    subject: "사회",
    unit: "우리 국토의 모습",
    date: today,
    active: true,
  },
  {
    id: "s5",
    subject: "영어",
    unit: "What Do You Do on Weekends?",
    date: today,
    active: true,
  },
];
const initialEntries: Entry[] = [
  {
    id: "e1",
    sessionId: "s1",
    student: "민준",
    subject: "수학",
    unit: "분수의 나눗셈",
    summary:
      "분수 나눗셈은 역수를 곱하면 된다.\n약분하는 방법을 배웠다.\n문제를 풀 때 단위를 확인해야 한다.",
    level: "understood",
    recordedDate: today,
    recordedAt: `${today}T14:58:00+09:00`,
    submittedAt: "14:58",
  },
  {
    id: "e2",
    sessionId: "s1",
    student: "지우",
    subject: "수학",
    unit: "분수의 나눗셈",
    summary:
      "역수 개념이 헷갈렸다.\n분모와 분자를 바꾸는 것은 알겠다.\n큰 수 문제는 조금 더 연습하고 싶다.",
    level: "unsure",
    recordedDate: today,
    recordedAt: `${today}T14:59:00+09:00`,
    submittedAt: "14:59",
  },
  {
    id: "e3",
    sessionId: "s1",
    student: "서연",
    subject: "수학",
    unit: "분수의 나눗셈",
    summary:
      "문제를 풀 때 계산 순서를 배웠다.\n약분은 할 수 있다.\n응용 문제는 도움이 필요하다.",
    level: "needHelp",
    recordedDate: today,
    recordedAt: `${today}T15:00:00+09:00`,
    submittedAt: "15:00",
  },
];

function readStorage<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    return JSON.parse(localStorage.getItem(key) || "null") ?? fallback;
  } catch {
    return fallback;
  }
}

function toSession(row: SupabaseSessionRow): Session {
  return {
    id: row.id,
    subject: row.subject,
    unit: row.unit,
    date: row.date,
    active: row.active,
  };
}

function toEntry(row: SupabaseEntryRow): Entry {
  return {
    id: row.id,
    sessionId: row.session_id,
    student: row.student,
    subject: row.subject,
    unit: row.unit,
    summary: row.summary,
    level: row.level,
    recordedDate: row.recorded_date,
    recordedAt: row.recorded_at,
    submittedAt: row.submitted_at,
  };
}

export default function Home() {
  const [mode, setMode] = useState<"student" | "teacher">("student");
  const [sessions, setSessions] = useState<Session[]>(initialSessions);
  const [entries, setEntries] = useState<Entry[]>(initialEntries);
  const [teacherPin, setTeacherPin] = useState("1111");
  const [teacherUnlocked, setTeacherUnlocked] = useState(false);
  const [syncStatus, setSyncStatus] = useState<
    "connected" | "local" | "error"
  >(supabase ? "connected" : "local");

  useEffect(() => {
    setSessions(readStorage("learning-sessions", initialSessions));
    setEntries(readStorage("learning-entries", initialEntries));
    setTeacherPin(localStorage.getItem("teacher-pin") || "1111");

    if (!supabase) return;
    Promise.all([
      supabase
        .from("learning_sessions")
        .select("id, subject, unit, date, active")
        .order("created_at", { ascending: false }),
    supabase
        .from("learning_entries")
        .select(
          "id, session_id, student, subject, unit, summary, level, recorded_date, recorded_at, submitted_at",
        )
        .order("created_at", { ascending: false }),
    ])
      .then(([sessionResult, entryResult]) => {
        if (sessionResult.error || entryResult.error) {
          throw sessionResult.error || entryResult.error;
        }
        if (sessionResult.data?.length) {
          setSessions(sessionResult.data.map(toSession));
        }
        if (entryResult.data?.length) {
          setEntries(entryResult.data.map(toEntry));
        }
        setSyncStatus("connected");
      })
      .catch(() => setSyncStatus("error"));
  }, []);

  useEffect(() => {
    localStorage.setItem("learning-sessions", JSON.stringify(sessions));
  }, [sessions]);
  useEffect(() => {
    localStorage.setItem("learning-entries", JSON.stringify(entries));
  }, [entries]);

  function openMode(nextMode: "student" | "teacher") {
    setMode(nextMode);
    if (nextMode === "student") setTeacherUnlocked(false);
  }

  async function submitEntry(entry: Entry) {
    setEntries((old) => [entry, ...old]);
    const session = sessions.find((item) => item.id === entry.sessionId);
    if (session) {
      const { error: sessionError } = await supabase
        .from("learning_sessions")
        .upsert(
          {
            id: session.id,
            subject: session.subject,
            unit: session.unit,
            date: session.date,
            active: session.active,
          },
          { onConflict: "id" },
        );
      if (sessionError) {
        setSyncStatus("error");
        return;
      }
    }
    const { error } = await supabase.from("learning_entries").insert({
      id: entry.id,
      session_id: entry.sessionId,
      student: entry.student,
      subject: entry.subject,
      unit: entry.unit,
      summary: entry.summary,
      level: entry.level,
      recorded_date: entry.recordedDate,
      recorded_at: entry.recordedAt,
      submitted_at: entry.submittedAt,
    });
    if (error) setSyncStatus("error");
  }

  async function activateSession(session: Session) {
    setSessions((old) =>
      old.map((item) =>
        item.subject === session.subject
          ? { ...item, active: item.id === session.id }
          : item,
      ),
    );
    const { error: resetError } = await supabase
      .from("learning_sessions")
      .update({ active: false })
      .eq("subject", session.subject)
      .neq("id", session.id);
    const { error } = await supabase
      .from("learning_sessions")
      .update({ active: true })
      .eq("id", session.id);
    if (resetError || error) setSyncStatus("error");
  }

  async function addSession(session: Session) {
    setSessions((old) => [
      session,
      ...old.map((item) =>
        item.subject === session.subject ? { ...item, active: false } : item,
      ),
    ]);
    const { error: resetError } = await supabase
      .from("learning_sessions")
      .update({ active: false })
      .eq("subject", session.subject);
    const { error } = await supabase.from("learning_sessions").insert({
      id: session.id,
      subject: session.subject,
      unit: session.unit,
      date: session.date,
      active: true,
    });
    if (resetError || error) setSyncStatus("error");
  }

  function changeTeacherPin(nextPin: string) {
    setTeacherPin(nextPin);
    localStorage.setItem("teacher-pin", nextPin);
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark">배</span>
          <div>
            <strong>오늘의 배움 기록</strong>
            <small>수업 끝 3분, 배움을 오래 남겨요</small>
          </div>
        </div>
        <div className="mode-switch" role="tablist" aria-label="사용자 모드">
          <button
            className={mode === "student" ? "selected" : ""}
            onClick={() => openMode("student")}
          >
            학생 화면
          </button>
          <button
            className={mode === "teacher" ? "selected" : ""}
            onClick={() => openMode("teacher")}
          >
            교사 대시보드
          </button>
        </div>
        <span
          className={`sync-indicator ${syncStatus}`}
          title={
            syncStatus === "connected"
              ? "Supabase에 연결됨"
              : "브라우저 저장소 사용 중"
          }
        >
          {syncStatus === "connected"
            ? "● Supabase 연결됨"
            : "● 로컬 저장 모드"}
        </span>
      </header>

      {mode === "student" ? (
        <StudentView sessions={sessions} onSubmit={submitEntry} />
      ) : teacherUnlocked ? (
        <TeacherView
          sessions={sessions}
          entries={entries}
          teacherPin={teacherPin}
          onActivate={activateSession}
          onAdd={addSession}
          onChangePin={changeTeacherPin}
          onLogout={() => setTeacherUnlocked(false)}
        />
      ) : (
        <TeacherLogin
          teacherPin={teacherPin}
          onSuccess={() => setTeacherUnlocked(true)}
          onBack={() => openMode("student")}
        />
      )}

      <footer>오늘의 배움 기록 · 우리 반의 이해를 함께 살펴봐요</footer>
    </main>
  );
}

function StudentView({
  sessions,
  onSubmit,
}: {
  sessions: Session[];
  onSubmit: (entry: Entry) => void | Promise<void>;
}) {
  const [student, setStudent] = useState("");
  const [subject, setSubject] = useState(subjects[0]);
  const [summary, setSummary] = useState("");
  const [level, setLevel] = useState<Level | "">("");
  const [submitted, setSubmitted] = useState(false);
  const activeSession =
    sessions.find(
      (session) =>
        session.active &&
        session.subject === subject &&
        session.date === today,
    ) ||
    sessions.find(
      (session) => session.active && session.subject === subject,
    );
  const canSubmit = Boolean(
    activeSession && student.trim() && summary.trim() && level,
  );

  function submit() {
    if (!activeSession || !level || !canSubmit) return;
    void onSubmit({
      id: crypto.randomUUID(),
      sessionId: activeSession.id,
      student: student.trim(),
      subject: activeSession.subject,
      unit: activeSession.unit,
      summary: summary.trim(),
      level,
      recordedDate: today,
      recordedAt: new Date().toISOString(),
      submittedAt: new Date().toLocaleTimeString("ko-KR", {
        hour: "2-digit",
        minute: "2-digit",
      }),
    });
    setSubmitted(true);
  }

  if (submitted) {
    return (
      <section className="student-wrap">
        <div className="success-card">
          <div className="success-icon">✓</div>
          <p className="eyebrow">제출 완료</p>
          <h1>
            오늘의 배움 기록이
            <br />잘 남겨졌어요.
          </h1>
          <p>선생님이 우리 반의 배움을 확인할 수 있어요.</p>
          <button
            className="primary"
            onClick={() => {
              setSummary("");
              setLevel("");
              setSubmitted(false);
            }}
          >
            새 기록 작성하기
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="student-wrap">
      <div className="student-card">
        <div className="date-row">
          <span>
            {new Date().toLocaleDateString("ko-KR", {
              year: "numeric",
              month: "long",
              day: "numeric",
              weekday: "long",
            })}
          </span>
          <span className="live-dot">● 오늘 수업</span>
        </div>
        <p className="eyebrow">수업 후 3분 기록</p>
        <h1>오늘의 배움 정리</h1>
        <p className="subtitle">오늘 배운 내용을 세 줄로 적어 봐요.</p>

        <label>
          내 이름
          <input
            value={student}
            onChange={(event) => setStudent(event.target.value)}
            placeholder="이름을 입력해 주세요"
          />
        </label>
        <label>
          오늘의 과목
          <select
            value={subject}
            onChange={(event) => setSubject(event.target.value)}
          >
            {subjects.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>

        {activeSession ? (
          <div className="unit-banner">
            <span>오늘의 단원</span>
            <strong>{activeSession.unit}</strong>
            <small>선생님이 지정한 단원이에요</small>
          </div>
        ) : (
          <div className="empty-state">
            {subject} 수업 단원이 아직 지정되지 않았어요.
          </div>
        )}

        <label>
          오늘 배운 내용을 3줄로 적어 봐요
          <textarea
            value={summary}
            onChange={(event) => setSummary(event.target.value)}
            placeholder={"1.\n2.\n3."}
            rows={5}
          />
        </label>
        <fieldset>
          <legend>오늘 수업, 얼마나 이해했나요?</legend>
          <div className="level-grid">
            {(Object.keys(levelMeta) as Level[]).map((key) => (
              <button
                type="button"
                key={key}
                className={`level ${
                  level === key
                    ? `active ${levelMeta[key].className}`
                    : ""
                }`}
                onClick={() => setLevel(key)}
              >
                <span>{levelMeta[key].emoji}</span>
                {levelMeta[key].label}
              </button>
            ))}
          </div>
        </fieldset>
        <button
          className="primary wide"
          disabled={!canSubmit}
          onClick={submit}
        >
          제출하기 <span>→</span>
        </button>
      </div>
    </section>
  );
}

function TeacherLogin({
  teacherPin,
  onSuccess,
  onBack,
}: {
  teacherPin: string;
  onSuccess: () => void;
  onBack: () => void;
}) {
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");

  function verifyPin() {
    if (pin === teacherPin) {
      setError("");
      onSuccess();
      return;
    }
    setError("인증번호가 올바르지 않습니다.");
  }

  return (
    <section className="auth-wrap">
      <div className="auth-card">
        <div className="auth-icon">🔐</div>
        <p className="eyebrow">교사 인증</p>
        <h1>교사 대시보드</h1>
        <p className="subtitle">
          대시보드에 들어가려면 인증번호를 입력해 주세요.
        </p>
        <label>
          인증번호
          <input
            type="password"
            inputMode="numeric"
            maxLength={4}
            value={pin}
            onChange={(event) => {
              setPin(event.target.value.replace(/\D/g, ""));
              setError("");
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter") verifyPin();
            }}
            placeholder="4자리 숫자"
            autoFocus
          />
        </label>
        {error && <p className="form-error">{error}</p>}
        <button
          className="primary wide"
          disabled={pin.length !== 4}
          onClick={verifyPin}
        >
          확인
        </button>
        <button className="text-link" onClick={onBack}>
          학생 화면으로 돌아가기
        </button>
      </div>
    </section>
  );
}

function TeacherView({
  sessions,
  entries,
  teacherPin,
  onActivate,
  onAdd,
  onChangePin,
  onLogout,
}: {
  sessions: Session[];
  entries: Entry[];
  teacherPin: string;
  onActivate: (session: Session) => void | Promise<void>;
  onAdd: (session: Session) => void | Promise<void>;
  onChangePin: (pin: string) => void;
  onLogout: () => void;
}) {
  const teacherSubjects = ["전체 과목", ...subjects];
  const [tab, setTab] = useState<"overview" | "heatmap">("overview");
  const [subject, setSubject] = useState(teacherSubjects[0]);
  const [showForm, setShowForm] = useState(false);
  const [showPinForm, setShowPinForm] = useState(false);
  const [unit, setUnit] = useState("");
  const [entryUnit, setEntryUnit] = useState("");
  const [entryDate, setEntryDate] = useState("");
  const [currentPin, setCurrentPin] = useState("");
  const [newPin, setNewPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [pinMessage, setPinMessage] = useState("");
  const currentSubject = subject === "전체 과목" ? "" : subject;
  const current = currentSubject
    ? sessions.find(
        (session) =>
          session.active && session.subject === currentSubject,
      ) || sessions.find((session) => session.subject === currentSubject)
    : undefined;
  const subjectEntries = currentSubject
    ? entries.filter((entry) => entry.subject === currentSubject)
    : entries;
  const availableUnits = Array.from(
    new Set(subjectEntries.map((entry) => entry.unit).filter(Boolean)),
  ).sort();
  const currentEntries = subjectEntries.filter(
    (entry) =>
      (!entryUnit || entry.unit === entryUnit) &&
      (!entryDate || entry.recordedDate === entryDate),
  );
  const counts = useMemo(
    () => ({
      understood: currentEntries.filter(
        (entry) => entry.level === "understood",
      ).length,
      unsure: currentEntries.filter((entry) => entry.level === "unsure")
        .length,
      needHelp: currentEntries.filter(
        (entry) => entry.level === "needHelp",
      ).length,
    }),
    [currentEntries],
  );

  function createSession() {
    if (!unit.trim() || !currentSubject) return;
    void onAdd({
      id: crypto.randomUUID(),
      subject: currentSubject,
      unit: unit.trim(),
      date: today,
      active: true,
    });
    setUnit("");
    setShowForm(false);
  }

  function downloadRecords() {
    const sortedEntries = [...currentEntries].sort(
      (left, right) =>
        (left.recordedDate || "").localeCompare(right.recordedDate || "") ||
        left.subject.localeCompare(right.subject, "ko-KR") ||
        left.unit.localeCompare(right.unit, "ko-KR") ||
        left.student.localeCompare(right.student, "ko-KR") ||
        (left.recordedAt || "").localeCompare(right.recordedAt || ""),
    );
    const levelLabels: Record<Level, string> = {
      understood: "이해함",
      unsure: "애매함",
      needHelp: "모름",
    };
    const overviewRows = sortedEntries.map((entry) => ({
      날짜: entry.recordedDate,
      과목: entry.subject,
      "단원(학습문제)": entry.unit,
      "학생 이름": entry.student,
      "3줄 요약 내용": entry.summary,
      이해도: levelLabels[entry.level],
    }));
    const students = Array.from(
      new Set(sortedEntries.map((entry) => entry.student)),
    ).sort((left, right) => left.localeCompare(right, "ko-KR"));
    const unitColumns = Array.from(
      new Set(
        sortedEntries
          .filter((entry) => entry.unit)
          .map((entry) => `${entry.subject} - ${entry.unit}`),
      ),
    ).sort((left, right) => left.localeCompare(right, "ko-KR"));
    const heatmapRows = students.map((student) => {
      const row: Record<string, string> = { "학생 이름": student };
      unitColumns.forEach((unitColumn) => {
        const record = sortedEntries.find(
          (entry) =>
            entry.student === student &&
            `${entry.subject} - ${entry.unit}` === unitColumn,
        );
        row[unitColumn] = record ? levelLabels[record.level] : "";
      });
      return row;
    });
    const workbook = XLSX.utils.book_new();
    const overviewSheet = XLSX.utils.json_to_sheet(overviewRows);
    const heatmapSheet = XLSX.utils.json_to_sheet(heatmapRows);
    overviewSheet["!cols"] = [
      { wch: 14 },
      { wch: 12 },
      { wch: 24 },
      { wch: 14 },
      { wch: 48 },
      { wch: 12 },
    ];
    heatmapSheet["!cols"] = [
      { wch: 14 },
      ...unitColumns.map(() => ({ wch: 30 })),
    ];
    XLSX.utils.book_append_sheet(workbook, overviewSheet, "오늘의 정리");
    XLSX.utils.book_append_sheet(workbook, heatmapSheet, "단원별 이해도");
    const downloadDate = new Date()
      .toISOString()
      .slice(0, 10)
      .replaceAll("-", "");
    XLSX.writeFile(
      workbook,
      `배움기록6학년1반다운로드${downloadDate}.xlsx`,
    );
  }

  function updatePin() {
    if (currentPin !== teacherPin) {
      setPinMessage("현재 인증번호가 올바르지 않습니다.");
      return;
    }
    if (!/^\d{4}$/.test(newPin)) {
      setPinMessage("새 인증번호는 숫자 4자리로 입력해 주세요.");
      return;
    }
    if (newPin !== confirmPin) {
      setPinMessage("새 인증번호가 서로 일치하지 않습니다.");
      return;
    }
    onChangePin(newPin);
    setCurrentPin("");
    setNewPin("");
    setConfirmPin("");
    setPinMessage("인증번호가 변경되었습니다.");
  }

  return (
    <section className="dashboard">
      <div className="dashboard-head">
        <div>
          <p className="eyebrow">학급 관리</p>
          <h1>6학년 1반 대시보드</h1>
          <p className="subtitle">
            오늘 우리 반의 배움을 확인하고 다음 수업을 준비해요.
          </p>
        </div>
        <div className="teacher-actions">
          <button
            className="outline"
            onClick={() => {
              setShowPinForm((value) => !value);
              setPinMessage("");
            }}
          >
            인증번호 변경
          </button>
          <button className="outline muted" onClick={onLogout}>
            잠금
          </button>
        </div>
      </div>

      {showPinForm && (
        <div className="pin-form">
          <div>
            <strong>교사 인증번호 변경</strong>
            <span>숫자 4자리로 설정해 주세요.</span>
          </div>
          <input
            type="password"
            inputMode="numeric"
            maxLength={4}
            value={currentPin}
            onChange={(event) =>
              setCurrentPin(event.target.value.replace(/\D/g, ""))
            }
            placeholder="현재 번호"
          />
          <input
            type="password"
            inputMode="numeric"
            maxLength={4}
            value={newPin}
            onChange={(event) =>
              setNewPin(event.target.value.replace(/\D/g, ""))
            }
            placeholder="새 번호"
          />
          <input
            type="password"
            inputMode="numeric"
            maxLength={4}
            value={confirmPin}
            onChange={(event) =>
              setConfirmPin(event.target.value.replace(/\D/g, ""))
            }
            placeholder="새 번호 확인"
          />
          <button className="primary" onClick={updatePin}>
            변경
          </button>
          {pinMessage && <small className="pin-message">{pinMessage}</small>}
        </div>
      )}

      <div className="control-row">
        <select
          value={subject}
          onChange={(event) => setSubject(event.target.value)}
        >
          {teacherSubjects.map((item) => (
            <option key={item}>{item}</option>
          ))}
        </select>
        <button
          className="outline"
          disabled={!currentSubject}
          onClick={() => setShowForm((value) => !value)}
        >
          ＋ 수업 단원 지정
        </button>
        <button className="outline muted" onClick={downloadRecords}>
          ↧ 기록 다운로드
        </button>
      </div>

      <div className="history-filters">
        <span>기록 조회</span>
        <select
          value={entryUnit}
          onChange={(event) => setEntryUnit(event.target.value)}
          aria-label="학습문제 필터"
        >
          <option value="">전체 학습문제</option>
          {availableUnits.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
        <input
          type="date"
          value={entryDate}
          onChange={(event) => setEntryDate(event.target.value)}
          aria-label="기록 날짜 필터"
        />
        {(entryUnit || entryDate) && (
          <button
            className="text-button"
            onClick={() => {
              setEntryUnit("");
              setEntryDate("");
            }}
          >
            필터 초기화
          </button>
        )}
      </div>

      {showForm && (
        <div className="session-form">
          <div>
            <strong>새 {subject} 수업 열기</strong>
            <span>학생 화면에 이 단원이 자동으로 표시됩니다.</span>
          </div>
          <input
            value={unit}
            onChange={(event) => setUnit(event.target.value)}
            placeholder="단원명을 입력해 주세요"
          />
          <button className="primary" onClick={createSession}>
            수업 열기
          </button>
        </div>
      )}

      <div className="current-session">
        <span className="status-pill">● {current?.active ? "진행 중" : "대기"}</span>
        <div>
          <small>오늘의 수업 · {current?.subject || subject}</small>
          <strong>{current?.unit || "지정된 수업이 없습니다"}</strong>
        </div>
        {current && !current.active && (
          <button
            className="text-button"
            onClick={() => void onActivate(current)}
          >
            학생 화면에 표시
          </button>
        )}
      </div>

      <div className="tab-row">
        <button
          className={tab === "overview" ? "active" : ""}
          onClick={() => setTab("overview")}
        >
          오늘의 정리 <span>{currentEntries.length}</span>
        </button>
        <button
          className={tab === "heatmap" ? "active" : ""}
          onClick={() => setTab("heatmap")}
        >
          단원별 이해도
        </button>
      </div>

      {tab === "overview" ? (
        <>
          <div className="stats">
            <div>
              <span>제출 학생</span>
              <strong>
                {currentEntries.length}
                <small>명</small>
              </strong>
            </div>
            <div>
              <span>이해했어요</span>
              <strong className="green-text">
                {counts.understood}
                <small>명</small>
              </strong>
            </div>
            <div>
              <span>도움이 필요해요</span>
              <strong className="red-text">
                {counts.needHelp}
                <small>명</small>
              </strong>
            </div>
          </div>
          <div className="entry-grid">
            {currentEntries.map((entry) => (
              <article className="entry-card" key={entry.id}>
                <div className="entry-top">
                  <strong>{entry.student}</strong>
                  <span
                    className={`level-tag ${
                      levelMeta[entry.level].className
                    }`}
                  >
                    {levelMeta[entry.level].emoji}{" "}
                    {levelMeta[entry.level].label}
                  </span>
                </div>
                <p>{entry.summary}</p>
                <div className="entry-meta">
                  <span>{entry.unit || "학습문제 미지정"}</span>
                  <small>
                    {entry.recordedDate} {entry.submittedAt} 제출
                  </small>
                </div>
              </article>
            ))}
          </div>
        </>
      ) : (
        <Heatmap entries={currentEntries} />
      )}
    </section>
  );
}

function Heatmap({ entries }: { entries: Entry[] }) {
  return (
    <div className="heatmap-card">
      <div className="heatmap-title">
        <div>
          <h2>단원별 이해도</h2>
          <p>색이 진할수록 보충 학습이 필요해요.</p>
        </div>
        <span className="legend">
          <i className="green" /> 이해했어요
          <i className="yellow" /> 애매해요
          <i className="red" /> 도움이 필요해요
        </span>
      </div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>학생</th>
              <th>학습문제</th>
              <th>날짜</th>
              <th>이해도</th>
            </tr>
          </thead>
          <tbody>
            {entries.map((entry) => (
              <tr key={entry.id}>
                <td>{entry.student}</td>
                <td>{entry.unit || "학습문제 미지정"}</td>
                <td>{entry.recordedDate}</td>
                <td>
                  <span
                    className={`heat-cell ${
                      levelMeta[entry.level].className
                    }`}
                  >
                    {levelMeta[entry.level].emoji}{" "}
                    {levelMeta[entry.level].label}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {entries.length === 0 && (
        <div className="empty-state">아직 제출된 기록이 없어요.</div>
      )}
    </div>
  );
}
