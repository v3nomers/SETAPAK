"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { AuthChangeEvent } from "@supabase/supabase-js";
import { getSupabaseBrowserClient } from "../lib/supabase/client";
import {
  clearSetapakCloudData,
  ensureAnonymousFirebaseUser,
  loadSetapakCloudState,
  migrateLocalProgressToFirestore,
  saveSetapakLetter,
  saveSetapakMission,
} from "../lib/firebase/client";
import {
  completedInWorld,
  missions,
  missionsForWorld,
  missionWorlds,
  nextRecommendedMission,
  type Mission,
} from "../lib/missions";
import {
  letterLearningStages,
  letterPacks,
  type LetterPack,
  type LetterStageId,
} from "../lib/letters";

const LOGIN_ENABLED = false;
const LOCAL_MISSION_PROGRESS_KEY = "setapak-mission-progress:local";

type Screen =
  | "splash"
  | "auth"
  | "parentPin"
  | "profile"
  | "assessment"
  | "home"
  | "map"
  | "letterGarden"
  | "letterLesson"
  | "activity"
  | "realWorld"
  | "reward"
  | "dashboard"
  | "weeklyReport"
  | "settings";

const screens: Array<{
  id: Screen;
  code: string;
  label: string;
  goal: string;
}> = [
  {
    id: "splash",
    code: "S01",
    label: "Pembuka",
    goal: "Mengenalkan janji SETAPAK dan satu jalan masuk.",
  },
  {
    id: "auth",
    code: "S02",
    label: "Masuk & persetujuan",
    goal: "Menjelaskan manfaat akun dan data minimum.",
  },
  {
    id: "parentPin",
    code: "S03",
    label: "PIN orang tua",
    goal: "Memisahkan ruang anak dan kendali orang tua.",
  },
  {
    id: "profile",
    code: "S04",
    label: "Profil anak",
    goal: "Membuat profil dengan data minimum.",
  },
  {
    id: "assessment",
    code: "S05",
    label: "Asesmen awal",
    goal: "Memetakan titik mulai melalui empat micro-task.",
  },
  {
    id: "home",
    code: "S06",
    label: "Beranda anak",
    goal: "Menampilkan satu misi rekomendasi.",
  },
  {
    id: "map",
    code: "S07",
    label: "Peta SETAPAK",
    goal: "Mengubah progres menjadi perjalanan yang mudah dipahami.",
  },
  {
    id: "activity",
    code: "S08",
    label: "Aktivitas",
    goal: "Menjalankan misi dengan bantuan dan umpan balik.",
  },
  {
    id: "realWorld",
    code: "S09",
    label: "Misi nyata",
    goal: "Memindahkan belajar dari layar ke lingkungan rumah.",
  },
  {
    id: "reward",
    code: "S10",
    label: "Hadiah",
    goal: "Menutup sesi dengan rasa berhasil.",
  },
  {
    id: "dashboard",
    code: "S11",
    label: "Dashboard",
    goal: "Menerjemahkan aktivitas menjadi langkah pendampingan.",
  },
  {
    id: "weeklyReport",
    code: "S12",
    label: "Laporan mingguan",
    goal: "Merangkum perkembangan dalam bahasa positif.",
  },
  {
    id: "settings",
    code: "S13",
    label: "Pengaturan",
    goal: "Memberi kendali privasi dan waktu belajar.",
  },
];

const assessmentTasks = [
  {
    prompt: "Mana yang sama?",
    options: ["A", "B", "A"],
    correct: 2,
    hint: "Cari bentuk yang sama dengan contoh A.",
  },
  {
    prompt: "Ketuk mengikuti urutan",
    options: ["1", "2", "3"],
    correct: 1,
    hint: "Mulai dari angka yang ada di tengah.",
  },
  {
    prompt: "Mana gambar untuk kata “bola”?",
    options: ["●", "◇", "△"],
    correct: 0,
    hint: "Bola berbentuk bulat.",
  },
  {
    prompt: "Mana yang berbunyi /b/?",
    options: ["B", "M", "S"],
    correct: 0,
    hint: "Dengarkan bunyi awalnya.",
  },
];

function BrandMark({ compact = false }: { compact?: boolean }) {
  return (
    <span className={`brand-mark ${compact ? "brand-mark--compact" : ""}`}>
      <span className="brand-step brand-step--one" />
      <span className="brand-step brand-step--two" />
      <span className="brand-step brand-step--three" />
      <span className="brand-star" aria-hidden="true">
        ★
      </span>
    </span>
  );
}

function speakIndonesian(text: string, rate = 0.88) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "id-ID";
  utterance.rate = rate;
  window.speechSynthesis.speak(utterance);
}

function AudioButton({ text }: { text: string }) {
  return (
    <button
      className="icon-button"
      type="button"
      onClick={() => speakIndonesian(text)}
    >
      <span aria-hidden="true">♪</span>
      <span className="sr-only">Dengarkan instruksi</span>
    </button>
  );
}

function celebrateTap() {
  if (typeof window === "undefined") return;
  const reduceMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;
  if (!reduceMotion && "vibrate" in navigator) {
    navigator.vibrate([35, 25, 60]);
  }

  try {
    const AudioContextClass =
      window.AudioContext ??
      (
        window as typeof window & {
          webkitAudioContext?: typeof AudioContext;
        }
      ).webkitAudioContext;
    if (!AudioContextClass) return;

    const context = new AudioContextClass();
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.12, context.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.42);
    gain.connect(context.destination);

    [523.25, 659.25, 783.99].forEach((frequency, index) => {
      const oscillator = context.createOscillator();
      oscillator.type = "sine";
      oscillator.frequency.value = frequency;
      oscillator.connect(gain);
      oscillator.start(context.currentTime + index * 0.09);
      oscillator.stop(context.currentTime + 0.26 + index * 0.09);
    });
    window.setTimeout(() => void context.close(), 700);
  } catch {
    // Audio feedback is optional; the activity works without it.
  }
}

function ProgressBar({ value }: { value: number }) {
  return (
    <div
      className="progress-track"
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(value)}
    >
      <span style={{ width: `${Math.max(4, value)}%` }} />
    </div>
  );
}

function PhoneHeader({
  title,
  onBack,
  audio,
}: {
  title: string;
  onBack?: () => void;
  audio?: string;
}) {
  return (
    <>
      <div className="phone-status" aria-hidden="true">
        <span>09:41</span>
        <span>● ● ●</span>
      </div>
      <div className="phone-toolbar">
        {onBack ? (
          <button className="back-button" type="button" onClick={onBack}>
            <span aria-hidden="true">‹</span>
            <span className="sr-only">Kembali</span>
          </button>
        ) : (
          <span className="toolbar-spacer" />
        )}
        <strong>{title}</strong>
        {audio ? <AudioButton text={audio} /> : <span className="toolbar-spacer" />}
      </div>
    </>
  );
}

function PrimaryButton({
  children,
  onClick,
  disabled,
  tone = "sky",
}: {
  children: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
  tone?: "sky" | "mint" | "navy" | "gold";
}) {
  return (
    <button
      className={`primary-button primary-button--${tone}`}
      type="button"
      onClick={onClick}
      disabled={disabled}
    >
      {children}
    </button>
  );
}

function SplashScreen({ onNext }: { onNext: () => void }) {
  return (
    <section className="screen screen--splash" aria-labelledby="splash-title">
      <div className="splash-brand">
        <span className="welcome-badge">✨ Petualangan belajar dimulai!</span>
        <BrandMark />
        <h1 id="splash-title">SETAPAK</h1>
        <p>Belajar Bertahap, Tumbuh Hebat</p>
        <div className="happy-cloud" aria-hidden="true">
          <span>★</span>
          <i />
          <i />
        </div>
      </div>
      <div className="screen-actions">
        <PrimaryButton onClick={onNext}>Ayo Mulai! 🚀</PrimaryButton>
        <span className="microcopy">Pendamping belajar anak usia 4–6 tahun</span>
      </div>
    </section>
  );
}

function AuthScreen({
  onAuthenticated,
}: {
  onAuthenticated: (userId: string, email: string | null) => Promise<void>;
}) {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function submit() {
    setBusy(true);
    setMessage("");
    setError("");

    try {
      const supabase = getSupabaseBrowserClient();
      const result =
        mode === "signup"
          ? await supabase.auth.signUp({ email, password })
          : await supabase.auth.signInWithPassword({ email, password });

      if (result.error) throw result.error;

      if (!result.data.session || !result.data.user) {
        setMessage(
          "Akun dibuat. Periksa email untuk mengonfirmasi akun, lalu kembali untuk masuk.",
        );
        return;
      }

      await onAuthenticated(
        result.data.user.id,
        result.data.user.email ?? null,
      );
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Belum berhasil terhubung. Silakan coba lagi.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="screen screen--paper" aria-labelledby="auth-title">
      <PhoneHeader title="Akun orang tua" />
      <div className="screen-scroll screen-scroll--form">
        <div className="intro-copy">
          <span className="eyebrow">Langkah orang tua</span>
          <h2 id="auth-title">Selamat datang</h2>
          <p>Masuk agar progres anak tersimpan aman di akun orang tua.</p>
        </div>
        <div className="auth-mode" aria-label="Pilih cara melanjutkan">
          <button
            className={mode === "signin" ? "is-active" : ""}
            type="button"
            onClick={() => {
              setMode("signin");
              setError("");
              setMessage("");
            }}
          >
            Masuk
          </button>
          <button
            className={mode === "signup" ? "is-active" : ""}
            type="button"
            onClick={() => {
              setMode("signup");
              setError("");
              setMessage("");
            }}
          >
            Buat akun
          </button>
        </div>
        <label className="field-label" htmlFor="parent-email">
          Email orang tua
          <input
            id="parent-email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="email"
          />
        </label>
        <label className="field-label" htmlFor="parent-password">
          Kata sandi
          <input
            id="parent-password"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete={
              mode === "signup" ? "new-password" : "current-password"
            }
            minLength={6}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !busy) void submit();
            }}
          />
        </label>
        <label className="consent-row">
          <input
            type="checkbox"
            checked={consent}
            onChange={(event) => setConsent(event.target.checked)}
          />
          <span>
            Saya setuju nama panggilan, usia, dan progres anak disimpan untuk
            pengalaman belajar.
          </span>
        </label>
        <div className="notice notice--mint">
          Data setiap keluarga dipisahkan dan hanya dapat dibuka oleh akun
          orang tua yang memilikinya.
        </div>
        {message ? <p className="success-text">{message}</p> : null}
        {error ? <p className="error-text">{error}</p> : null}
      </div>
      <div className="sticky-action">
        <PrimaryButton
          onClick={() => void submit()}
          disabled={
            busy || !email.includes("@") || password.length < 6 || !consent
          }
        >
          {busy
            ? "Menghubungkan..."
            : mode === "signup"
              ? "Buat akun"
              : "Masuk"}
        </PrimaryButton>
      </div>
    </section>
  );
}

function ParentPinScreen({
  savedPin,
  mode,
  onSuccess,
  onBack,
}: {
  savedPin: string;
  mode: "setup" | "unlock";
  onSuccess: (pin: string) => void;
  onBack: () => void;
}) {
  const [value, setValue] = useState(mode === "setup" ? "" : savedPin);
  const [error, setError] = useState("");

  function submit() {
    if (value.length !== 4) {
      setError("Masukkan empat angka.");
      return;
    }
    if (mode === "unlock" && value !== savedPin) {
      setError("PIN belum cocok. Coba lagi.");
      return;
    }
    setError("");
    onSuccess(value);
  }

  return (
    <section className="screen screen--gold" aria-labelledby="pin-title">
      <PhoneHeader
        title="Ruang orang tua"
        onBack={onBack}
        audio="Masukkan PIN empat angka."
      />
      <div className="pin-content">
        <div className="pin-emblem">PIN</div>
        <h2 id="pin-title">
          {mode === "setup" ? "Buat PIN orang tua" : "Masukkan PIN"}
        </h2>
        <p>
          {mode === "setup"
            ? "PIN melindungi pengaturan dan laporan."
            : "Buka dashboard dan kendali orang tua."}
        </p>
        <label className="pin-field" htmlFor="parent-pin">
          <span className="sr-only">PIN empat angka</span>
          <input
            id="parent-pin"
            type="password"
            inputMode="numeric"
            maxLength={4}
            value={value}
            onChange={(event) =>
              setValue(event.target.value.replace(/\D/g, "").slice(0, 4))
            }
            onKeyDown={(event) => {
              if (event.key === "Enter") submit();
            }}
          />
          <span className="pin-dots" aria-hidden="true">
            {[0, 1, 2, 3].map((index) => (
              <span
                className={index < value.length ? "is-filled" : ""}
                key={index}
              />
            ))}
          </span>
        </label>
        {error ? <p className="error-text">{error}</p> : null}
      </div>
      <div className="sticky-action">
        <PrimaryButton onClick={submit} tone="gold">
          {mode === "setup" ? "Simpan PIN" : "Buka ruang orang tua"}
        </PrimaryButton>
      </div>
    </section>
  );
}

function ProfileScreen({
  name,
  age,
  onName,
  onAge,
  onNext,
  onBack,
  saving,
  error,
}: {
  name: string;
  age: number;
  onName: (name: string) => void;
  onAge: (age: number) => void;
  onNext: () => Promise<void>;
  onBack: () => void;
  saving: boolean;
  error: string;
}) {
  return (
    <section className="screen screen--paper" aria-labelledby="profile-title">
      <PhoneHeader title="Profil anak" onBack={onBack} />
      <div className="screen-scroll screen-scroll--form">
        <div className="avatar avatar--large" aria-hidden="true">
          {name.trim().charAt(0).toUpperCase() || "A"}
        </div>
        <div className="intro-copy intro-copy--compact">
          <h2 id="profile-title">Kenalan dulu, yuk</h2>
          <p>Gunakan nama panggilan dan rentang usia.</p>
        </div>
        <label className="field-label" htmlFor="child-name">
          Nama panggilan
          <input
            id="child-name"
            value={name}
            onChange={(event) => onName(event.target.value)}
            maxLength={18}
          />
        </label>
        <fieldset className="age-picker">
          <legend>Usia anak</legend>
          <div>
            {[4, 5, 6].map((option) => (
              <button
                className={option === age ? "is-selected" : ""}
                type="button"
                onClick={() => onAge(option)}
                key={option}
                aria-pressed={option === age}
              >
                {option}
              </button>
            ))}
          </div>
        </fieldset>
        <div className="notice notice--mint">
          Tidak memakai tanggal lahir atau foto anak.
        </div>
        {error ? <p className="error-text">{error}</p> : null}
      </div>
      <div className="sticky-action">
        <PrimaryButton
          onClick={() => void onNext()}
          disabled={saving || name.trim().length < 2}
          tone="mint"
        >
          {saving ? "Menyimpan..." : "Simpan profil"}
        </PrimaryButton>
      </div>
    </section>
  );
}

function AssessmentScreen({
  index,
  onAnswer,
  onBack,
  saving,
  error,
}: {
  index: number;
  onAnswer: (correct: boolean) => Promise<void>;
  onBack: () => void;
  saving: boolean;
  error: string;
}) {
  const [hint, setHint] = useState(false);
  const task = assessmentTasks[index];

  function choose(optionIndex: number) {
    if (saving) return;
    setHint(false);
    const correct = optionIndex === task.correct;
    if (correct) celebrateTap();
    void onAnswer(correct);
  }

  return (
    <section className="screen screen--coral" aria-labelledby="assessment-title">
      <PhoneHeader
        title="Yuk, coba!"
        onBack={onBack}
        audio={`${task.prompt}. ${task.hint}`}
      />
      <div className="assessment-content">
        <div className="screen-kicker">
          {index + 1} dari {assessmentTasks.length}
        </div>
        <ProgressBar value={((index + 1) / assessmentTasks.length) * 100} />
        <h2 id="assessment-title">{task.prompt}</h2>
        <div className="assessment-example">A</div>
        <div className="option-grid">
          {task.options.map((option, optionIndex) => (
            <button
              type="button"
              key={`${option}-${optionIndex}`}
              onClick={() => choose(optionIndex)}
              disabled={saving}
            >
              {option}
            </button>
          ))}
        </div>
        {saving ? <p className="success-text">Menyimpan hasil...</p> : null}
        {error ? <p className="error-text">{error}</p> : null}
        {hint ? <p className="hint-text">{task.hint}</p> : null}
        <button
          className="help-link"
          type="button"
          onClick={() => setHint(true)}
        >
          Tampilkan bantuan
        </button>
      </div>
    </section>
  );
}

function HomeScreen({
  name,
  age,
  completed,
  lettersCompleted,
  onMission,
  onMap,
  onLetters,
  onParent,
}: {
  name: string;
  age: number;
  completed: number[];
  lettersCompleted: string[];
  onMission: (id: number) => void;
  onMap: () => void;
  onLetters: () => void;
  onParent: () => void;
}) {
  const nextMission = nextRecommendedMission(completed, age);
  const nextWorld = missionWorlds[nextMission.worldId];
  const progress = (completed.length / missions.length) * 100;

  return (
    <section
      className="screen screen--sky screen--home"
      aria-labelledby="home-title"
    >
      <div className="phone-status phone-status--inside" aria-hidden="true">
        <span>09:41</span>
        <span>● ● ●</span>
      </div>
      <div className="child-home-header">
        <div>
          <span className="eyebrow">Hari ini</span>
          <h2 id="home-title">Halo, {name || "Aira"}!</h2>
        </div>
        <button className="avatar" type="button" onClick={onParent}>
          {(name || "A").charAt(0).toUpperCase()}
          <span className="sr-only">Buka ruang orang tua</span>
        </button>
      </div>
      <div className="mission-feature">
        <div className="mission-world-label">
          <span>{nextWorld.icon}</span>
          {nextWorld.name} · Level {nextMission.level}
        </div>
        <div className={`mission-orb mission-orb--${nextMission.color}`}>
          <span aria-hidden="true">{nextMission.icon}</span>
        </div>
        <span className="screen-kicker">✨ Rekomendasi hari ini</span>
        <h3>{nextMission.title}</h3>
        <p>
          {nextMission.skill} • {nextMission.duration}
        </p>
        <small className="mission-objective">{nextMission.objective}</small>
        <PrimaryButton
          onClick={() => onMission(nextMission.id)}
          tone="sky"
        >
          Mulai misi! 🌟
        </PrimaryButton>
      </div>
      <button
        className="letter-garden-entry"
        type="button"
        onClick={onLetters}
      >
        <span className="letter-garden-vines" aria-hidden="true">
          <i>A</i>
          <i>b</i>
          <i>✦</i>
        </span>
        <span className="letter-garden-icon" aria-hidden="true">
          🌻
        </span>
        <span>
          <small>BARU · 26 PETUALANGAN HURUF</small>
          <strong>Kebun Huruf A–Z</strong>
          <em>
            Dengar, rekam suara, kenali, dan tracing ·{" "}
            {lettersCompleted.length}/26
          </em>
        </span>
        <b aria-hidden="true">›</b>
      </button>
      <div className="journey-summary">
        <div className="section-heading">
          <strong>Perjalananmu</strong>
          <span>
            {completed.length} / {missions.length}
          </span>
        </div>
        <ProgressBar value={progress} />
        <button className="secondary-button" type="button" onClick={onMap}>
          Lihat peta SETAPAK
        </button>
      </div>
      <button className="parent-entry" type="button" onClick={onParent}>
        <span aria-hidden="true">🔒</span> Ruang orang tua
      </button>
    </section>
  );
}

function MapScreen({
  completed,
  selected,
  age,
  onSelect,
  onBack,
}: {
  completed: number[];
  selected: number;
  age: number;
  onSelect: (id: number) => void;
  onBack: () => void;
}) {
  const selectedMission = missions[selected] ?? missions[0];
  const [worldId, setWorldId] = useState(selectedMission.worldId);
  const world = missionWorlds[worldId];
  const worldMissions = missionsForWorld(worldId);
  const worldDone = completedInWorld(completed, worldId);

  return (
    <section className="screen screen--paper" aria-labelledby="map-title">
      <PhoneHeader title="Peta SETAPAK" onBack={onBack} />
      <div className="screen-scroll curriculum-map">
        <div className="map-intro">
          <span className="eyebrow">48 misi · 6 dunia</span>
          <h2 id="map-title">Pilih dunia petualangan</h2>
          <p>Setiap misi dilanjutkan dengan kegiatan tanpa layar.</p>
        </div>
        <div className="world-tabs" aria-label="Pilih dunia belajar">
          {missionWorlds.map((item) => {
            const done = completedInWorld(completed, item.id);
            return (
              <button
                className={`world-tab world-tab--${item.color} ${
                  item.id === worldId ? "is-selected" : ""
                }`}
                type="button"
                onClick={() => setWorldId(item.id)}
                aria-pressed={item.id === worldId}
                key={item.id}
              >
                <span>{item.icon}</span>
                <strong>{item.name}</strong>
                <small>{done}/8</small>
              </button>
            );
          })}
        </div>
        <section className={`world-panel world-panel--${world.color}`}>
          <div className="world-panel-heading">
            <div className="world-panel-icon" aria-hidden="true">
              {world.icon}
            </div>
            <div>
              <span className="eyebrow">
                Dunia {world.id + 1} · {worldDone}/8 selesai
              </span>
              <h3>{world.name}</h3>
              <p>{world.subtitle}</p>
            </div>
          </div>
          <ProgressBar value={(worldDone / worldMissions.length) * 100} />
          <small className="foundation-note">{world.foundation}</small>
        </section>
        <div className="mission-list">
          {worldMissions.map((mission, index) => {
            const done = completed.includes(mission.id);
            const isRecommended =
              !done &&
              (index === 0 ||
                completed.includes(worldMissions[index - 1]?.id));
            return (
              <button
                className={`mission-list-card ${
                  done ? "is-done" : ""
                } ${isRecommended ? "is-recommended" : ""}`}
                type="button"
                onClick={() => onSelect(mission.id)}
                key={mission.id}
              >
                <span className={`mission-list-icon tone--${mission.color}`}>
                  {done ? "✓" : mission.icon}
                </span>
                <span className="mission-list-copy">
                  <span>
                    <small>
                      {mission.code} · Level {mission.level}
                    </small>
                    {mission.minAge > age ? (
                      <i>Ideal mulai usia {mission.minAge}</i>
                    ) : isRecommended ? (
                      <i>Disarankan</i>
                    ) : null}
                  </span>
                  <strong>{mission.title}</strong>
                  <small>
                    {mission.skill} · {mission.duration}
                  </small>
                </span>
                <span className="mission-list-arrow">›</span>
              </button>
            );
          })}
        </div>
        <div className="map-guidance">
          <strong>Tidak perlu terburu-buru</strong>
          <p>
            Anak boleh memilih dunia yang disukai. Level adalah panduan
            tantangan, bukan nilai kemampuan.
          </p>
        </div>
      </div>
    </section>
  );
}

function LetterMagicBackground({
  letter,
  count = 18,
}: {
  letter?: string;
  count?: number;
}) {
  const symbols = letter
    ? [letter, letter.toLowerCase(), "✦", "●", "✿"]
    : ["A", "b", "C", "d", "✦", "✿"];

  return (
    <div className="letter-magic-background" aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <span key={index}>{symbols[index % symbols.length]}</span>
      ))}
    </div>
  );
}

function LetterGardenScreen({
  name,
  completed,
  selectedLetter,
  onSelect,
  onBack,
}: {
  name: string;
  completed: string[];
  selectedLetter: string;
  onSelect: (letter: string) => void;
  onBack: () => void;
}) {
  const [filter, setFilter] = useState<"all" | "vowels" | "consonants">("all");
  const vowels = new Set(["A", "I", "U", "E", "O"]);
  const nameLetters = Array.from(
    new Set(
      name
        .toUpperCase()
        .split("")
        .filter((letter) => letterPacks.some((pack) => pack.letter === letter)),
    ),
  );
  const visibleLetters = letterPacks.filter((pack) => {
    if (filter === "vowels") return vowels.has(pack.letter);
    if (filter === "consonants") return !vowels.has(pack.letter);
    return true;
  });
  const recommended =
    letterPacks.find(
      (pack) =>
        nameLetters.includes(pack.letter) && !completed.includes(pack.letter),
    ) ??
    letterPacks.find(
      (pack) => vowels.has(pack.letter) && !completed.includes(pack.letter),
    ) ??
    letterPacks.find((pack) => !completed.includes(pack.letter)) ??
    letterPacks[0];

  return (
    <section
      className="screen screen--letter-garden"
      aria-labelledby="letter-garden-title"
    >
      <LetterMagicBackground count={22} />
      <PhoneHeader title="Kebun Huruf" onBack={onBack} />
      <div className="screen-scroll letter-garden-scroll">
        <header className="letter-garden-hero">
          <div className="garden-sun" aria-hidden="true">
            ☀️
          </div>
          <div className="garden-letter-tree" aria-hidden="true">
            <span>A</span>
            <span>b</span>
            <span>Z</span>
            <i>🌳</i>
          </div>
          <span className="eyebrow">26 TEMAN HURUF · 8 TAHAP PER HURUF</span>
          <h2 id="letter-garden-title">
            Huruf mana yang ingin berteman denganmu?
          </h2>
          <p>
            Dengarkan, ucapkan, rekam, bentuk, tracing, lalu temukan di dunia
            nyata.
          </p>
          <div className="garden-progress-card">
            <div>
              <span className="garden-progress-flower">
                {completed.length >= 26 ? "🌻" : completed.length >= 13 ? "🌼" : "🌱"}
              </span>
              <div>
                <strong>{completed.length} dari 26 huruf</strong>
                <small>Kebun {name || "Aira"} sedang bertumbuh</small>
              </div>
            </div>
            <ProgressBar value={(completed.length / 26) * 100} />
          </div>
        </header>

        <button
          className={`recommended-letter-card recommended-letter-card--${recommended.color}`}
          type="button"
          onClick={() => onSelect(recommended.letter)}
        >
          <span className="recommended-letter-glow" aria-hidden="true" />
          <span className="recommended-letter-symbol">
            {recommended.letter}
            <small>{recommended.lower}</small>
          </span>
          <span>
            <small>✨ PILIHAN UNTUK HARI INI</small>
            <strong>{recommended.theme}</strong>
            <em>
              {nameLetters.includes(recommended.letter)
                ? `Huruf ini ada di nama ${name || "anak"}`
                : `${recommended.name} · bunyi ${recommended.sound}`}
            </em>
          </span>
          <b>Mulai ›</b>
        </button>

        {nameLetters.length ? (
          <div className="name-letter-strip">
            <span>Huruf dalam nama {name}</span>
            <div>
              {nameLetters.map((letter) => (
                <button
                  type="button"
                  onClick={() => onSelect(letter)}
                  key={letter}
                >
                  {letter}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        <div className="letter-filter" aria-label="Saring huruf">
          {[
            ["all", "Semua A–Z"],
            ["vowels", "Vokal"],
            ["consonants", "Konsonan"],
          ].map(([value, label]) => (
            <button
              className={filter === value ? "is-selected" : ""}
              type="button"
              onClick={() =>
                setFilter(value as "all" | "vowels" | "consonants")
              }
              aria-pressed={filter === value}
              key={value}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="alphabet-garden" aria-label="Daftar huruf">
          {visibleLetters.map((pack, index) => {
            const isDone = completed.includes(pack.letter);
            const isNameLetter = nameLetters.includes(pack.letter);
            return (
              <button
                className={`alphabet-flower alphabet-flower--${pack.color} ${
                  isDone ? "is-grown" : ""
                } ${selectedLetter === pack.letter ? "is-last" : ""}`}
                type="button"
                onClick={() => onSelect(pack.letter)}
                key={pack.letter}
                aria-label={`${pack.letter}, ${pack.theme}${
                  isDone ? ", sudah dijelajahi" : ""
                }`}
              >
                <span className="alphabet-petal" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                  <i />
                </span>
                <strong>{pack.letter}</strong>
                <small>{pack.lower}</small>
                <em>{pack.mascot}</em>
                {isDone ? <b>✓</b> : isNameLetter ? <b>nama</b> : null}
                <span className="flower-stem" aria-hidden="true" />
                <span className="flower-leaf" aria-hidden="true" />
                <span
                  className="letter-spark"
                  aria-hidden="true"
                  style={{ animationDelay: `${(index % 7) * -0.35}s` }}
                >
                  ✦
                </span>
              </button>
            );
          })}
        </div>

        <div className="letter-garden-note">
          <span>💛</span>
          <p>
            Satu hari cukup satu huruf baru dan dua huruf lama. Anak boleh
            berhenti saat masih merasa senang.
          </p>
        </div>
      </div>
    </section>
  );
}

function VoicePractice({
  pack,
  onTried,
}: {
  pack: LetterPack;
  onTried: () => void;
}) {
  const [parentAllowed, setParentAllowed] = useState(false);
  const [status, setStatus] = useState<
    "idle" | "requesting" | "recording" | "ready" | "error"
  >("idle");
  const [seconds, setSeconds] = useState(4);
  const [audioUrl, setAudioUrl] = useState("");
  const [error, setError] = useState("");
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const stopRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (stopRef.current) window.clearTimeout(stopRef.current);
      streamRef.current?.getTracks().forEach((track) => track.stop());
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, [audioUrl]);

  async function startRecording() {
    setError("");
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      setStatus("error");
      setError("Perekaman suara belum didukung di perangkat ini.");
      return;
    }

    setStatus("requesting");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
      });
      streamRef.current = stream;
      chunksRef.current = [];
      const recorder = new MediaRecorder(stream);
      recorderRef.current = recorder;
      recorder.ondataavailable = (event) => {
        if (event.data.size) chunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, {
          type: recorder.mimeType || "audio/webm",
        });
        if (audioUrl) URL.revokeObjectURL(audioUrl);
        setAudioUrl(URL.createObjectURL(blob));
        setStatus("ready");
        streamRef.current?.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        onTried();
      };
      recorder.start();
      setSeconds(4);
      setStatus("recording");
      timerRef.current = window.setInterval(() => {
        setSeconds((previous) => Math.max(0, previous - 1));
      }, 1000);
      stopRef.current = window.setTimeout(() => {
        if (recorder.state === "recording") recorder.stop();
        if (timerRef.current) window.clearInterval(timerRef.current);
      }, 4200);
    } catch {
      setStatus("error");
      setError(
        "Mikrofon belum diizinkan. Pendamping dapat mengizinkan atau melewati tahap ini.",
      );
    }
  }

  function stopRecording() {
    if (recorderRef.current?.state === "recording") {
      recorderRef.current.stop();
    }
    if (timerRef.current) window.clearInterval(timerRef.current);
    if (stopRef.current) window.clearTimeout(stopRef.current);
  }

  if (!parentAllowed) {
    return (
      <div className="microphone-parent-gate">
        <div className="microphone-shield">
          <span>🎙️</span>
          <i>🛡️</i>
        </div>
        <h3>Minta pendamping, ya</h3>
        <p>
          Suara hanya diputar di perangkat ini, tidak diunggah, dan hilang
          ketika halaman ditutup.
        </p>
        <button
          type="button"
          onClick={() => setParentAllowed(true)}
        >
          Pendamping mengizinkan mikrofon
        </button>
        <button
          className="voice-skip"
          type="button"
          onClick={onTried}
        >
          Lewati rekaman
        </button>
      </div>
    );
  }

  return (
    <div className={`voice-studio voice-studio--${status}`}>
      <div className="voice-model">
        <div className="voice-model-letter">
          {pack.letter}
          <small>{pack.lower}</small>
        </div>
        <div>
          <span>Dengarkan contoh</span>
          <strong>
            “{pack.name}”, bunyinya {pack.sound}
          </strong>
        </div>
        <AudioButton
          text={`Ini huruf ${pack.name}. Bunyinya ${pack.sound}. ${pack.examples
            .map((example) => example.word)
            .join(", ")}.`}
        />
      </div>

      <div className="voice-wave" aria-hidden="true">
        {Array.from({ length: 18 }, (_, index) => (
          <i
            key={index}
            style={{ animationDelay: `${index * -0.06}s` }}
          />
        ))}
      </div>

      <div className="recording-orb">
        <span>{status === "recording" ? seconds : "🎙️"}</span>
        {status === "recording" ? <i /> : null}
      </div>

      <p>
        {status === "recording"
          ? `Ucapkan: ${pack.sound}, ${pack.examples[0].word}`
          : status === "ready"
            ? "Hebat! Sekarang dengarkan suaramu sendiri."
            : "Tekan rekam, lalu tirukan bunyi dan satu kata."}
      </p>

      {status === "recording" ? (
        <button className="record-button is-recording" type="button" onClick={stopRecording}>
          Berhenti
        </button>
      ) : (
        <button
          className="record-button"
          type="button"
          onClick={() => void startRecording()}
          disabled={status === "requesting"}
        >
          {status === "requesting"
            ? "Meminta izin..."
            : audioUrl
              ? "Rekam ulang"
              : "Mulai rekam 4 detik"}
        </button>
      )}

      {audioUrl ? (
        <div className="voice-playback">
          <span>🔒 Rekaman lokal</span>
          <audio controls src={audioUrl}>
            Perangkat tidak mendukung pemutar suara.
          </audio>
        </div>
      ) : null}
      {error ? <p className="error-text">{error}</p> : null}
      {status === "error" ? (
        <button className="voice-skip" type="button" onClick={onTried}>
          Lanjut tanpa rekaman
        </button>
      ) : null}
    </div>
  );
}

function LetterTracePad({
  character,
  color,
  hint,
  onTried,
}: {
  character: string;
  color: LetterPack["color"];
  hint: string;
  onTried: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const maskRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const pointsRef = useRef(0);
  const insideRef = useRef(0);
  const [progress, setProgress] = useState(0);
  const [attempted, setAttempted] = useState(false);
  const strokeColor = {
    sky: "#35a7e0",
    mint: "#42c99a",
    gold: "#e9aa18",
    coral: "#ff6f61",
  }[color];

  const drawGuide = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const width = Math.max(280, rect.width);
    const height = 292;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    canvas.style.height = `${height}px`;
    const context = canvas.getContext("2d");
    if (!context) return;
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.save();
    context.scale(ratio, ratio);
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.font = `900 230px "Comic Sans MS", "Segoe Print", sans-serif`;
    context.fillStyle = "rgba(18, 59, 93, 0.09)";
    context.strokeStyle = "rgba(255, 255, 255, 0.9)";
    context.lineWidth = 5;
    context.strokeText(character, width / 2, height / 2 + 8);
    context.fillText(character, width / 2, height / 2 + 8);
    context.restore();

    const mask = document.createElement("canvas");
    mask.width = canvas.width;
    mask.height = canvas.height;
    const maskContext = mask.getContext("2d");
    if (maskContext) {
      maskContext.scale(ratio, ratio);
      maskContext.textAlign = "center";
      maskContext.textBaseline = "middle";
      maskContext.font = `900 230px "Comic Sans MS", "Segoe Print", sans-serif`;
      maskContext.fillStyle = "#000";
      maskContext.fillText(character, width / 2, height / 2 + 8);
    }
    maskRef.current = mask;
  }, [character]);

  useEffect(() => {
    drawGuide();
    const resize = () => drawGuide();
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, [drawGuide]);

  function pointFromEvent(event: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
    };
  }

  function samplePoint(x: number, y: number) {
    const maskContext = maskRef.current?.getContext("2d");
    if (!maskContext) return;
    pointsRef.current += 1;
    const pixel = maskContext.getImageData(
      Math.max(0, Math.min(maskRef.current!.width - 1, Math.round(x))),
      Math.max(0, Math.min(maskRef.current!.height - 1, Math.round(y))),
      1,
      1,
    ).data;
    if (pixel[3] > 20) insideRef.current += 1;
    const effort = Math.min(72, pointsRef.current * 0.8);
    const guidance =
      pointsRef.current > 0 ? (insideRef.current / pointsRef.current) * 28 : 0;
    const nextProgress = Math.round(Math.min(100, effort + guidance));
    setProgress(nextProgress);
    if (pointsRef.current >= 48 && insideRef.current / pointsRef.current >= 0.3) {
      setAttempted(true);
    }
  }

  function pointerDown(event: React.PointerEvent<HTMLCanvasElement>) {
    const point = pointFromEvent(event);
    if (!point) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drawingRef.current = true;
    lastPointRef.current = point;
    samplePoint(point.x, point.y);
  }

  function pointerMove(event: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current) return;
    const canvas = canvasRef.current;
    const point = pointFromEvent(event);
    const lastPoint = lastPointRef.current;
    if (!canvas || !point || !lastPoint) return;
    const context = canvas.getContext("2d");
    if (!context) return;
    context.beginPath();
    context.moveTo(lastPoint.x, lastPoint.y);
    context.lineTo(point.x, point.y);
    context.lineCap = "round";
    context.lineJoin = "round";
    context.lineWidth = Math.max(22, canvas.width / 16);
    context.strokeStyle = strokeColor;
    context.shadowColor = strokeColor;
    context.shadowBlur = 12;
    context.stroke();
    context.shadowBlur = 0;
    lastPointRef.current = point;
    samplePoint(point.x, point.y);
  }

  function pointerUp() {
    drawingRef.current = false;
    lastPointRef.current = null;
  }

  function reset() {
    pointsRef.current = 0;
    insideRef.current = 0;
    setProgress(0);
    setAttempted(false);
    drawGuide();
  }

  return (
    <div className={`trace-pad trace-pad--${color}`}>
      <div className="trace-pad-instruction">
        <span className="trace-start-star">★</span>
        <p>{hint}</p>
        <button type="button" onClick={reset}>
          Ulangi
        </button>
      </div>
      <div className="trace-canvas-wrap">
        <span className="trace-comet" aria-hidden="true">
          ✦
        </span>
        <canvas
          ref={canvasRef}
          onPointerDown={pointerDown}
          onPointerMove={pointerMove}
          onPointerUp={pointerUp}
          onPointerCancel={pointerUp}
          aria-label={`Area tracing huruf ${character}`}
        />
        <span className="trace-character-label" aria-hidden="true">
          {character}
        </span>
      </div>
      <div className="trace-progress">
        <span>Jejak bercahaya</span>
        <ProgressBar value={progress} />
      </div>
      <button
        className="trace-finish-button"
        type="button"
        onClick={onTried}
        disabled={!attempted}
      >
        {attempted ? "Jejak selesai! ✨" : "Ikuti bentuk huruf dengan jari"}
      </button>
    </div>
  );
}

function LetterTracePair({
  pack,
  onTried,
}: {
  pack: LetterPack;
  onTried: () => void;
}) {
  const [letterCase, setLetterCase] = useState<"upper" | "lower">("upper");
  const [tried, setTried] = useState<Array<"upper" | "lower">>([]);
  const character = letterCase === "upper" ? pack.letter : pack.lower;
  const hint =
    letterCase === "upper"
      ? pack.upperStrokes.join(". ")
      : pack.lowerHint;

  function completeCurrent() {
    const next = tried.includes(letterCase) ? tried : [...tried, letterCase];
    setTried(next);
    if (next.includes("upper") && next.includes("lower")) {
      celebrateTap();
      onTried();
      return;
    }
    setLetterCase("lower");
  }

  return (
    <div className="trace-pair">
      <div className="letter-case-tabs">
        <button
          className={letterCase === "upper" ? "is-selected" : ""}
          type="button"
          onClick={() => setLetterCase("upper")}
        >
          {tried.includes("upper") ? "✓ " : ""}
          {pack.letter} besar
        </button>
        <button
          className={letterCase === "lower" ? "is-selected" : ""}
          type="button"
          onClick={() => setLetterCase("lower")}
        >
          {tried.includes("lower") ? "✓ " : ""}
          {pack.lower} kecil
        </button>
      </div>
      <LetterTracePad
        key={`${pack.letter}-${letterCase}`}
        character={character}
        color={pack.color}
        hint={hint}
        onTried={completeCurrent}
      />
    </div>
  );
}

function LetterLessonScreen({
  pack,
  childName,
  onBack,
  onComplete,
  onGarden,
}: {
  pack: LetterPack;
  childName: string;
  onBack: () => void;
  onComplete: (letter: string) => void;
  onGarden: () => void;
}) {
  const [stageIndex, setStageIndex] = useState(0);
  const [findTargets, setFindTargets] = useState<string[]>([]);
  const [soundPlayed, setSoundPlayed] = useState<number[]>([]);
  const [recordTried, setRecordTried] = useState(false);
  const [buildStep, setBuildStep] = useState(0);
  const [traceTried, setTraceTried] = useState(false);
  const [recallDone, setRecallDone] = useState(false);
  const [worldDone, setWorldDone] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [celebrating, setCelebrating] = useState(false);
  const stage = letterLearningStages[stageIndex];
  const targetPosition = pack.id % 4;
  const recallOptions = [...pack.confusables];
  recallOptions.splice(targetPosition, 0, pack.letter);
  const findOptions = [
    { key: "upper", value: pack.letter },
    { key: "distractor-1", value: pack.confusables[0] },
    { key: "lower", value: pack.lower },
    { key: "distractor-2", value: pack.confusables[1] },
    { key: "distractor-3", value: pack.confusables[2] },
  ];

  function stageReady(stageId: LetterStageId) {
    if (stageId === "hello") return true;
    if (stageId === "find")
      return findTargets.includes("upper") && findTargets.includes("lower");
    if (stageId === "sound") return soundPlayed.length === 3;
    if (stageId === "record") return recordTried;
    if (stageId === "build") return buildStep >= pack.upperStrokes.length;
    if (stageId === "trace") return traceTried;
    if (stageId === "recall") return recallDone;
    return worldDone;
  }

  function nextStage() {
    if (!stageReady(stage.id)) return;
    setFeedback("");
    if (stageIndex === letterLearningStages.length - 1) {
      onComplete(pack.letter);
      celebrateTap();
      setCelebrating(true);
      return;
    }
    setStageIndex((previous) => previous + 1);
  }

  function chooseFind(key: string) {
    if (key === "upper" || key === "lower") {
      setFindTargets((previous) =>
        previous.includes(key) ? previous : [...previous, key],
      );
      speakIndonesian(
        key === "upper"
          ? `${pack.letter} besar`
          : `${pack.lower} kecil`,
      );
      setFeedback("Ya, itu teman huruf yang kita cari!");
      return;
    }
    setFeedback(`Lihat lagi bentuk ${pack.letter} dan ${pack.lower}.`);
  }

  function playExample(index: number) {
    const example = pack.examples[index];
    speakIndonesian(`${example.word}. Bunyi awalnya ${pack.sound}.`);
    setSoundPlayed((previous) =>
      previous.includes(index) ? previous : [...previous, index],
    );
  }

  function chooseRecall(value: string) {
    if (value === pack.letter) {
      celebrateTap();
      setRecallDone(true);
      setFeedback(`Kamu masih ingat huruf ${pack.letter}!`);
    } else {
      setFeedback(`Belum. Ingat petunjuknya: ${pack.memoryCue}`);
    }
  }

  if (celebrating) {
    return (
      <section className={`screen letter-celebration letter-celebration--${pack.color}`}>
        <LetterMagicBackground letter={pack.letter} count={28} />
        <div className="letter-fireworks" aria-hidden="true">
          {Array.from({ length: 12 }, (_, index) => (
            <i key={index}>✦</i>
          ))}
        </div>
        <div className="letter-celebration-content">
          <span className="celebration-crown">👑</span>
          <div className="celebration-letter">
            {pack.letter}
            <small>{pack.lower}</small>
            <span>{pack.mascot}</span>
          </div>
          <span className="eyebrow">BUNGA HURUF BARU TUMBUH!</span>
          <h2>Hebat, {childName || "Aira"}!</h2>
          <p>
            Kamu sudah melihat, mendengar, mengucapkan, membentuk, dan menulis
            huruf <strong>{pack.letter}</strong>.
          </p>
          <div className="letter-memory-medal">
            <span>🏅</span>
            <div>
              <strong>{pack.theme}</strong>
              <small>{pack.memoryCue}</small>
            </div>
          </div>
        </div>
        <div className="sticky-action">
          <PrimaryButton onClick={onGarden} tone="mint">
            Kembali ke Kebun Huruf 🌻
          </PrimaryButton>
        </div>
      </section>
    );
  }

  let stageContent: React.ReactNode;

  if (stage.id === "hello") {
    stageContent = (
      <div className="letter-hello-stage">
        <div className={`living-letter living-letter--${pack.color}`}>
          <span>{pack.letter}</span>
          <small>{pack.lower}</small>
          <i>{pack.mascot}</i>
          <b aria-hidden="true">✦</b>
        </div>
        <span className="eyebrow">TEMAN HURUF BARU</span>
        <h2>Halo, aku {pack.letter}!</h2>
        <p>
          Namaku <strong>{pack.name}</strong>. Bunyiku{" "}
          <strong>{pack.sound}</strong>.
        </p>
        <button
          className="letter-listen-button"
          type="button"
          onClick={() =>
            speakIndonesian(
              `Halo ${childName || "teman"}. Aku huruf ${pack.name}. Bunyiku ${pack.sound}. ${pack.story}`,
              0.8,
            )
          }
        >
          <span>🔊</span>
          Dengarkan perkenalanku
        </button>
        <blockquote>{pack.story}</blockquote>
        <div className="hello-examples">
          {pack.examples.map((example) => (
            <span key={example.word}>
              <i>{example.icon}</i>
              {example.word}
            </span>
          ))}
        </div>
      </div>
    );
  } else if (stage.id === "find") {
    stageContent = (
      <div className="letter-find-stage">
        <div className="letter-stage-heading">
          <span>🔎</span>
          <div>
            <span className="eyebrow">MATA DETEKTIF</span>
            <h2>Temukan {pack.letter} dan {pack.lower}</h2>
          </div>
        </div>
        <p>Ketuk huruf besar dan huruf kecilnya.</p>
        <div className="letter-find-grid">
          {findOptions.map((option, index) => (
            <button
              className={`find-letter find-letter--${(pack.id + index) % 4} ${
                findTargets.includes(option.key) ? "is-found" : ""
              }`}
              type="button"
              onClick={() => chooseFind(option.key)}
              key={option.key}
            >
              {option.value}
              {findTargets.includes(option.key) ? <span>✓</span> : null}
            </button>
          ))}
        </div>
      </div>
    );
  } else if (stage.id === "sound") {
    stageContent = (
      <div className="letter-sound-stage">
        <div className="letter-stage-heading">
          <span>🔊</span>
          <div>
            <span className="eyebrow">TELINGA SUPER</span>
            <h2>Dengarkan bunyi {pack.sound}</h2>
          </div>
        </div>
        <div className={`sound-letter-orb sound-letter-orb--${pack.color}`}>
          <span>{pack.letter}</span>
          <i />
          <i />
          <i />
        </div>
        <p>Ketuk ketiga gambar dan dengarkan bunyi awalnya.</p>
        <div className="sound-example-cards">
          {pack.examples.map((example, index) => (
            <button
              className={soundPlayed.includes(index) ? "is-heard" : ""}
              type="button"
              onClick={() => playExample(index)}
              key={example.word}
            >
              <span>{example.icon}</span>
              <strong>{example.word}</strong>
              <small>
                {soundPlayed.includes(index) ? "Sudah didengar ✓" : "Ketuk untuk dengar"}
              </small>
            </button>
          ))}
        </div>
      </div>
    );
  } else if (stage.id === "record") {
    stageContent = (
      <div className="letter-record-stage">
        <div className="letter-stage-heading">
          <span>🎙️</span>
          <div>
            <span className="eyebrow">STUDIO SUARA</span>
            <h2>Dengarkan suaramu</h2>
          </div>
        </div>
        <VoicePractice
          pack={pack}
          onTried={() => setRecordTried(true)}
        />
      </div>
    );
  } else if (stage.id === "build") {
    stageContent = (
      <div className="letter-build-stage">
        <div className="letter-stage-heading">
          <span>🧩</span>
          <div>
            <span className="eyebrow">BENGKEL HURUF</span>
            <h2>Bangun huruf {pack.letter}</h2>
          </div>
        </div>
        <div className={`letter-blueprint letter-blueprint--${pack.color}`}>
          <span>{pack.letter}</span>
          <i />
          <i />
          <i />
        </div>
        <p>{pack.memoryCue}</p>
        <div className="stroke-build-list">
          {pack.upperStrokes.map((instruction, index) => (
            <article
              className={`${index < buildStep ? "is-done" : ""} ${
                index === buildStep ? "is-current" : ""
              }`}
              key={instruction}
            >
              <span>{index < buildStep ? "✓" : index + 1}</span>
              <p>{instruction}</p>
            </article>
          ))}
        </div>
        <button
          className="build-step-button"
          type="button"
          onClick={() =>
            setBuildStep((previous) =>
              Math.min(pack.upperStrokes.length, previous + 1),
            )
          }
          disabled={buildStep >= pack.upperStrokes.length}
        >
          {buildStep >= pack.upperStrokes.length
            ? "Huruf berhasil dibangun! ✨"
            : `Pasang bagian ${buildStep + 1}`}
        </button>
      </div>
    );
  } else if (stage.id === "trace") {
    stageContent = (
      <div className="letter-trace-stage">
        <div className="letter-stage-heading">
          <span>✍️</span>
          <div>
            <span className="eyebrow">JEJAK CAHAYA</span>
            <h2>Tracing {pack.letter} dan {pack.lower}</h2>
          </div>
        </div>
        <p>Gunakan jari atau pena digital. Tidak harus langsung rapi.</p>
        <LetterTracePair
          pack={pack}
          onTried={() => setTraceTried(true)}
        />
      </div>
    );
  } else if (stage.id === "recall") {
    stageContent = (
      <div className="letter-recall-stage">
        <div className="letter-stage-heading">
          <span>🧠</span>
          <div>
            <span className="eyebrow">MESIN INGATAN</span>
            <h2>Masih ingat tanpa contoh?</h2>
          </div>
        </div>
        <div className="memory-clouds" aria-hidden="true">
          <span>☁️</span>
          <span>?</span>
          <span>✦</span>
        </div>
        <p>
          Aku punya bunyi <strong>{pack.sound}</strong> dan{" "}
          {pack.memoryCue.toLowerCase()}
        </p>
        <div className="recall-options">
          {recallOptions.map((value, index) => (
            <button
              className={recallDone && value === pack.letter ? "is-correct" : ""}
              type="button"
              onClick={() => chooseRecall(value)}
              key={`${value}-${index}`}
            >
              {value}
            </button>
          ))}
        </div>
      </div>
    );
  } else {
    stageContent = (
      <div className="letter-world-stage">
        <div className="world-letter-portal">
          <span>{pack.letter}</span>
          <small>{pack.lower}</small>
          <i>{pack.mascot}</i>
        </div>
        <span className="eyebrow">JAUHKAN LAYAR SEBENTAR</span>
        <h2>Berburu huruf di dunia nyata</h2>
        <div className="letter-world-task">
          <span>🌍</span>
          <strong>{pack.worldTask}</strong>
        </div>
        <div className="letter-world-ideas">
          <span>👆 Tulis di udara</span>
          <span>🧵 Bentuk dengan tali</span>
          <span>📚 Cari pada buku</span>
        </div>
        <label className="done-check letter-world-check">
          <input
            type="checkbox"
            checked={worldDone}
            onChange={(event) => setWorldDone(event.target.checked)}
          />
          <span>Kami sudah mencari, membentuk, atau menulisnya</span>
        </label>
      </div>
    );
  }

  const ready = stageReady(stage.id);

  return (
    <section
      className={`screen letter-lesson letter-lesson--${pack.color}`}
      aria-labelledby="letter-stage-title"
    >
      <LetterMagicBackground letter={pack.letter} count={20} />
      <PhoneHeader
        title={`${pack.letter} · ${stage.label}`}
        onBack={onBack}
        audio={`${pack.name}. Bunyinya ${pack.sound}. ${pack.story}`}
      />
      <div className="letter-stage-progress">
        <div>
          {letterLearningStages.map((item, index) => (
            <span
              className={`${index < stageIndex ? "is-done" : ""} ${
                index === stageIndex ? "is-current" : ""
              }`}
              key={item.id}
              aria-label={`${item.label}${
                index === stageIndex ? ", tahap sekarang" : ""
              }`}
            >
              {index < stageIndex ? "✓" : item.icon}
            </span>
          ))}
        </div>
        <ProgressBar
          value={((stageIndex + (ready ? 0.8 : 0.25)) / letterLearningStages.length) * 100}
        />
      </div>
      <div className="screen-scroll letter-lesson-scroll">
        <div id="letter-stage-title" className="sr-only">
          {stage.label} huruf {pack.letter}
        </div>
        {stageContent}
        {feedback ? (
          <div className="letter-feedback">
            <span>{ready ? "🌟" : "💡"}</span>
            <p>{feedback}</p>
          </div>
        ) : null}
      </div>
      <div className="sticky-action letter-stage-action">
        <PrimaryButton onClick={nextStage} disabled={!ready} tone="sky">
          {stageIndex === letterLearningStages.length - 1
            ? "Tanam bunga huruf! 🌻"
            : ready
              ? `Lanjut: ${letterLearningStages[stageIndex + 1].label} ›`
              : "Selesaikan tahap ini"}
        </PrimaryButton>
      </div>
    </section>
  );
}

function MissionActivity({
  mission,
  onComplete,
}: {
  mission: Mission;
  onComplete: () => void;
}) {
  const [feedback, setFeedback] = useState("");
  const [showHint, setShowHint] = useState(false);
  const [selected, setSelected] = useState<number[]>([]);
  const [step, setStep] = useState(0);
  const finished = useRef(false);
  const task = mission.task;

  function finish(success: string) {
    if (finished.current) return;
    finished.current = true;
    celebrateTap();
    setFeedback(success);
    window.setTimeout(onComplete, 850);
  }

  function choose(index: number) {
    if (finished.current) return;

    if (task.kind === "choice") {
      if (index === task.correctIndex) {
        finish(task.success);
      } else {
        setShowHint(true);
        setFeedback("Belum cocok. Kita coba sekali lagi.");
      }
      return;
    }

    if (task.kind === "collect") {
      if (!task.correctIndices.includes(index)) {
        setShowHint(true);
        setFeedback("Yang itu belum termasuk. Cari pilihan lain.");
        return;
      }
      const nextSelected = selected.includes(index)
        ? selected.filter((value) => value !== index)
        : [...selected, index];
      setSelected(nextSelected);
      if (
        task.correctIndices.every((correctIndex) =>
          nextSelected.includes(correctIndex),
        )
      ) {
        finish(task.success);
      } else {
        setFeedback(
          `Bagus, sudah ${nextSelected.length} dari ${task.correctIndices.length}.`,
        );
      }
      return;
    }

    if (task.kind === "sequence") {
      if (index !== task.order[step]) {
        setShowHint(true);
        setFeedback("Urutannya belum pas. Pikirkan langkah berikutnya.");
        return;
      }
      const nextStep = step + 1;
      setStep(nextStep);
      setSelected((previous) => [...previous, index]);
      if (nextStep === task.order.length) {
        finish(task.success);
      } else {
        setFeedback(`Hebat. Lanjutkan langkah ke-${nextStep + 1}.`);
      }
    }
  }

  function completeActionStep() {
    if (task.kind !== "action" || finished.current) return;
    const nextStep = step + 1;
    setStep(nextStep);
    if (nextStep === task.steps.length) {
      finish(task.success);
    } else {
      setFeedback(`Langkah ${nextStep} selesai. Lanjut, ya!`);
    }
  }

  const options =
    task.kind === "choice" || task.kind === "collect"
      ? task.options
      : task.kind === "sequence"
        ? task.items
        : [];
  const audioText = `${mission.instruction}. ${
    task.kind === "choice" && task.story ? `${task.story}. ` : ""
  }${task.prompt}. ${task.hint}`;

  return (
    <div className="activity-body activity-body--catalog">
      <div className="activity-meta">
        <span>{mission.code}</span>
        <span>Level {mission.level}</span>
        <span>{mission.duration}</span>
      </div>
      <div className="activity-title-row">
        <span className={`activity-mission-icon tone--${mission.color}`}>
          {mission.icon}
        </span>
        <div>
          <span className="screen-kicker">{mission.skill}</span>
          <h2>{mission.title}</h2>
        </div>
      </div>
      <div className="objective-card">
        <strong>Yang sedang dilatih</strong>
        <p>{mission.objective}</p>
      </div>
      {task.kind === "choice" && task.story ? (
        <blockquote className="mission-story">{task.story}</blockquote>
      ) : null}
      <div className="task-heading">
        <p className="question">{task.prompt}</p>
        <AudioButton text={audioText} />
      </div>

      {task.kind === "action" ? (
        <div className="action-steps">
          {task.steps.map((item, index) => (
            <article
              className={`${index < step ? "is-done" : ""} ${
                index === step ? "is-current" : ""
              }`}
              key={item}
            >
              <span>{index < step ? "✓" : index + 1}</span>
              <p>{item}</p>
            </article>
          ))}
          <button
            className="action-step-button"
            type="button"
            onClick={completeActionStep}
            disabled={step >= task.steps.length}
          >
            {step === task.steps.length - 1
              ? "Aku sudah melakukan semuanya"
              : `Langkah ${step + 1} selesai`}
          </button>
        </div>
      ) : (
        <div
          className={`catalog-options catalog-options--${task.kind}`}
          aria-label={task.prompt}
        >
          {options.map((option, index) => {
            const picked = selected.includes(index);
            return (
              <button
                className={picked ? "is-picked" : ""}
                type="button"
                onClick={() => choose(index)}
                disabled={picked && task.kind === "sequence"}
                key={`${option.label}-${index}`}
              >
                <span>{option.icon}</span>
                <small>{option.label}</small>
                {task.kind === "sequence" && picked ? (
                  <i>{selected.indexOf(index) + 1}</i>
                ) : null}
              </button>
            );
          })}
        </div>
      )}

      <p className={feedback ? "feedback is-visible" : "feedback"}>
        {feedback ||
          (task.kind === "collect"
            ? "Pilih semua jawaban yang cocok."
            : task.kind === "sequence"
              ? "Mulai dari langkah pertama."
              : task.kind === "action"
                ? "Lakukan satu langkah pada satu waktu."
                : "Pilih satu jawaban.")}
      </p>
      {showHint ? (
        <div className="adaptive-hint">
          <span>💡</span>
          <p>{task.hint}</p>
        </div>
      ) : (
        <button
          className="help-link"
          type="button"
          onClick={() => setShowHint(true)}
        >
          Aku butuh petunjuk
        </button>
      )}
    </div>
  );
}

function ActivityScreen({
  mission,
  onComplete,
  onBack,
}: {
  mission: Mission;
  onComplete: () => void;
  onBack: () => void;
}) {
  return (
    <section
      className={`screen screen--activity screen--${mission.color}`}
      aria-label={mission.title}
    >
      <PhoneHeader
        title={mission.title}
        onBack={onBack}
        audio={`${mission.instruction}. ${mission.task.prompt}`}
      />
      <ProgressBar value={35} />
      <div className="screen-scroll activity-scroll">
        <MissionActivity mission={mission} onComplete={onComplete} />
      </div>
    </section>
  );
}

function RealWorldScreen({
  mission,
  onComplete,
  onBack,
}: {
  mission: Mission;
  onComplete: () => void;
  onBack: () => void;
}) {
  const [ready, setReady] = useState(false);
  return (
    <section className="screen screen--gold" aria-labelledby="world-title">
      <PhoneHeader
        title="Misi dunia nyata"
        onBack={onBack}
        audio={mission.worldTask}
      />
      <div className="world-content">
        <div className="world-number" aria-hidden="true">
          {mission.icon}
        </div>
        <span className="screen-kicker">
          Tahap 2 · Jauhkan layar sebentar
        </span>
        <h2 id="world-title">{mission.worldTask}</h2>
        <div className="real-world-details">
          <article>
            <span>🧺</span>
            <div>
              <strong>Yang disiapkan</strong>
              <p>{mission.materials}</p>
            </div>
          </article>
          <article>
            <span>💬</span>
            <div>
              <strong>Pertanyaan pendamping</strong>
              <p>{mission.parentPrompt}</p>
            </div>
          </article>
          <article>
            <span>👀</span>
            <div>
              <strong>Yang dapat diamati</strong>
              <p>{mission.observation}</p>
            </div>
          </article>
        </div>
        <p className="privacy-note">
          Ajak orang tua mendampingi. Tidak perlu mengunggah foto atau video.
        </p>
        <label className="done-check">
          <input
            type="checkbox"
            checked={ready}
            onChange={(event) => setReady(event.target.checked)}
          />
          <span>Kami sudah bermain dan berbincang</span>
        </label>
      </div>
      <div className="sticky-action">
        <PrimaryButton onClick={onComplete} disabled={!ready} tone="mint">
          Selesai
        </PrimaryButton>
      </div>
    </section>
  );
}

function RewardScreen({
  name,
  mission,
  completedCount,
  onDone,
}: {
  name: string;
  mission: Mission;
  completedCount: number;
  onDone: () => void;
}) {
  return (
    <section className="screen screen--mint" aria-labelledby="reward-title">
      <div className="confetti" aria-hidden="true">
        {Array.from({ length: 16 }, (_, index) => (
          <i key={index} />
        ))}
      </div>
      <div className="reward-content">
        <div className="reward-star">★</div>
        <h2 id="reward-title">Hebat, {name || "Aira"}!</h2>
        <p>
          Kamu menyelesaikan <strong>{mission.title}</strong>.
        </p>
        <div className="reward-chip">🎉 + 1 langkah baru!</div>
        <div className="reward-progress">
          <span>
            Perjalanan {completedCount} dari {missions.length}
          </span>
          <ProgressBar value={(completedCount / missions.length) * 100} />
        </div>
      </div>
      <div className="sticky-action">
        <PrimaryButton onClick={onDone} tone="mint">
          Kembali ke beranda
        </PrimaryButton>
      </div>
    </section>
  );
}

function DashboardScreen({
  name,
  completed,
  lettersCompleted,
  onReport,
  onSettings,
  onBack,
}: {
  name: string;
  completed: number[];
  lettersCompleted: string[];
  onReport: () => void;
  onSettings: () => void;
  onBack: () => void;
}) {
  const count = completed.length;
  const activeWorlds = missionWorlds.filter(
    (world) => completedInWorld(completed, world.id) > 0,
  ).length;
  return (
    <section className="screen screen--paper" aria-labelledby="dashboard-title">
      <PhoneHeader title="Dashboard orang tua" onBack={onBack} />
      <div className="screen-scroll dashboard-scroll">
        <div className="section-heading dashboard-heading">
          <div>
            <span className="eyebrow">Ringkasan minggu ini</span>
            <h2 id="dashboard-title">{name || "Aira"}</h2>
          </div>
          <span className="status-badge">
            {count || lettersCompleted.length ? "Berkembang" : "Mulai"}
          </span>
        </div>
        <div className="stat-grid">
          <article>
            <strong>{count}</strong>
            <span>misi selesai</span>
          </article>
          <article>
            <strong>{lettersCompleted.length}</strong>
            <span>huruf dijelajahi</span>
          </article>
          <article>
            <strong>{activeWorlds}</strong>
            <span>dunia dijelajahi</span>
          </article>
        </div>
        <div className="letter-dashboard-card">
          <div>
            <span className="letter-dashboard-icon">🌻</span>
            <div>
              <span className="eyebrow">KEBUN HURUF</span>
              <h3>{lettersCompleted.length} dari 26 teman huruf</h3>
              <p>
                Melihat, mendengar, mengucapkan, dan tracing huruf besar-kecil.
              </p>
            </div>
          </div>
          <ProgressBar value={(lettersCompleted.length / 26) * 100} />
          <div className="learned-letter-chips">
            {lettersCompleted.length ? (
              lettersCompleted.map((letter) => (
                <span key={letter}>{letter}</span>
              ))
            ) : (
              <small>Belum ada huruf yang selesai dijelajahi.</small>
            )}
          </div>
          <small className="voice-privacy-dashboard">
            🔒 Rekaman suara tidak disimpan atau diunggah.
          </small>
        </div>
        <div className="dashboard-card">
          <div className="dashboard-card-heading">
            <h3>Jejak pengalaman</h3>
            <p>Dibandingkan dengan perjalanan anak sendiri.</p>
          </div>
          {missionWorlds.map((world) => {
            const worldCount = completedInWorld(completed, world.id);
            return (
              <div className="skill-row skill-row--world" key={world.id}>
                <span className="skill-world-icon">{world.icon}</span>
                <div>
                  <span>{world.name}</span>
                  <ProgressBar value={(worldCount / 8) * 100} />
                </div>
                <small>
                  {worldCount === 0
                    ? "Belum dicoba"
                    : worldCount < 3
                      ? "Mulai berkembang"
                      : worldCount < 7
                        ? "Makin mantap"
                        : "Siap tantangan baru"}
                </small>
              </div>
            );
          })}
          <p className="assessment-disclaimer">
            Ringkasan ini adalah catatan pengalaman bermain, bukan tes,
            diagnosis, atau perbandingan dengan anak lain.
          </p>
        </div>
        <div className="recommendation">
          <span className="eyebrow">Rekomendasi berikutnya</span>
          <p>
            {lettersCompleted.length
              ? `Ulangi huruf ${lettersCompleted[lettersCompleted.length - 1]} tanpa contoh, lalu pilih satu huruf dalam nama ${name || "anak"}.`
              : count
              ? "Pilih satu misi yang belum dicoba dari dunia yang paling sedikit dijelajahi. Gunakan petunjuk bertahap bila diperlukan."
              : "Mulai dari satu huruf dalam nama anak. Beri waktu berpikir sebelum menawarkan bantuan."}
          </p>
        </div>
        <div className="dashboard-links">
          <button type="button" onClick={onReport}>
            Lihat laporan mingguan <span>›</span>
          </button>
          <button type="button" onClick={onSettings}>
            Pengaturan & privasi <span>›</span>
          </button>
        </div>
      </div>
    </section>
  );
}

function WeeklyReportScreen({
  name,
  completed,
  lettersCompleted,
  onBack,
}: {
  name: string;
  completed: number[];
  lettersCompleted: string[];
  onBack: () => void;
}) {
  const exploredWorlds = missionWorlds
    .map((world) => ({
      ...world,
      count: completedInWorld(completed, world.id),
    }))
    .filter((world) => world.count > 0)
    .sort((a, b) => b.count - a.count);
  const mostExplored = exploredWorlds[0];

  return (
    <section className="screen screen--paper" aria-labelledby="report-title">
      <PhoneHeader title="Laporan mingguan" onBack={onBack} />
      <div className="screen-scroll report-scroll">
        <div className="report-sheet">
          <div className="report-brand">
            <BrandMark compact />
            <strong>SETAPAK</strong>
          </div>
          <span className="eyebrow">20–26 Juli 2026</span>
          <h2 id="report-title">Perjalanan {name || "Aira"}</h2>
          <div className="report-highlight">
            <span>Yang paling terlihat</span>
            <strong>
              {mostExplored
                ? `${name || "Aira"} paling sering menjelajahi ${mostExplored.name}: ${mostExplored.subtitle.toLowerCase()}.`
                : `${name || "Aira"} siap memulai langkah pertama.`}
            </strong>
          </div>
          <h3>Aktivitas minggu ini</h3>
          <ul>
            <li>
              <strong>{completed.length}</strong> misi selesai
            </li>
            <li>
              <strong>{completed.length}</strong> aktivitas nyata
            </li>
            <li>
              <strong>{completed.length * 6}</strong> menit terpandu
            </li>
            <li>
              <strong>{exploredWorlds.length}</strong> dari 6 dunia dijelajahi
            </li>
            <li>
              <strong>{lettersCompleted.length}</strong> huruf dijelajahi
            </li>
          </ul>
          <div className="report-letter-summary">
            <span>Kebun Huruf</span>
            <p>
              {lettersCompleted.length
                ? `Huruf yang sudah ditemui: ${lettersCompleted.join(", ")}. Ulangi dalam permainan singkat agar ingatan bertahan.`
                : "Belum ada perjalanan huruf yang selesai. Mulai dari huruf dalam nama anak."}
            </p>
          </div>
          <div className="report-next">
            <span>Saran pekan depan</span>
            <p>
              {mostExplored
                ? "Ulangi satu misi favorit, lalu pilih satu dunia yang belum banyak dijelajahi. Catat cara anak mencoba, bukan hanya jawaban akhirnya."
                : "Mulai dengan satu misi singkat dan berhenti ketika anak masih ingin bermain lagi."}
            </p>
          </div>
          <p className="report-disclaimer">
            Laporan ini adalah dokumentasi proses bermain. Bukan diagnosis
            perkembangan dan tidak membandingkan anak dengan anak lain.
          </p>
        </div>
        <button className="secondary-button" type="button" disabled>
          PDF segera tersedia
        </button>
      </div>
    </section>
  );
}

function SettingsScreen({
  onBack,
  onReset,
  onSignOut,
  showSignOut,
  busy,
}: {
  onBack: () => void;
  onReset: () => Promise<void>;
  onSignOut: () => Promise<void>;
  showSignOut: boolean;
  busy: boolean;
}) {
  const [audio, setAudio] = useState(true);
  const [reminder, setReminder] = useState(false);
  const [breaks, setBreaks] = useState(true);

  return (
    <section className="screen screen--paper" aria-labelledby="settings-title">
      <PhoneHeader title="Pengaturan" onBack={onBack} />
      <div className="screen-scroll settings-scroll">
        <h2 id="settings-title" className="sr-only">
          Pengaturan dan privasi
        </h2>
        <div className="settings-group">
          <span className="settings-label">Pengalaman belajar</span>
          <label className="setting-row">
            <span>
              <strong>Audio instruksi</strong>
              <small>Putar suara saat diminta</small>
            </span>
            <input
              type="checkbox"
              checked={audio}
              onChange={(event) => setAudio(event.target.checked)}
            />
          </label>
          <label className="setting-row">
            <span>
              <strong>Pengingat belajar</strong>
              <small>Segera tersedia</small>
            </span>
            <input
              type="checkbox"
              checked={reminder}
              onChange={(event) => setReminder(event.target.checked)}
            />
          </label>
          <label className="setting-row">
            <span>
              <strong>Jeda otomatis</strong>
              <small>Ingatkan setelah sesi singkat</small>
            </span>
            <input
              type="checkbox"
              checked={breaks}
              onChange={(event) => setBreaks(event.target.checked)}
            />
          </label>
        </div>
        <div className="settings-group">
          <span className="settings-label">Data & privasi</span>
          <button className="setting-link" type="button" disabled>
            <span>
              <strong>Unduh data</strong>
              <small>Segera tersedia</small>
            </span>
            <span>›</span>
          </button>
          <button
            className="setting-link"
            type="button"
            onClick={() => void onReset()}
            disabled={busy}
          >
            <span>
              <strong>Hapus data anak</strong>
              <small>Hapus profil, asesmen, dan progres</small>
            </span>
            <span>›</span>
          </button>
          {showSignOut ? (
            <button
              className="setting-link"
              type="button"
              onClick={() => void onSignOut()}
              disabled={busy}
            >
              <span>
                <strong>Keluar dari akun</strong>
                <small>Akun dan data tetap tersimpan</small>
              </span>
              <span aria-hidden="true">›</span>
            </button>
          ) : null}
        </div>
        <div className="privacy-note">
          <strong>Privasi anak</strong>
          <p>
            Nama panggilan, usia, progres, dan pengaturan saja. Tidak memakai
            foto anak. Rekaman latihan bunyi hanya diputar pada perangkat dan
            tidak dikirim ke server.
          </p>
        </div>
      </div>
    </section>
  );
}

function dataMessage(cause: unknown, fallback: string) {
  const message = cause instanceof Error ? cause.message : "";
  if (
    message.includes("PGRST205") ||
    message.includes("schema cache") ||
    message.includes("does not exist")
  ) {
    return "Database SETAPAK belum disiapkan. Jalankan migrasi Supabase terlebih dahulu.";
  }
  return message || fallback;
}

function cloudDataMessage(cause: unknown) {
  const code =
    typeof cause === "object" && cause && "code" in cause
      ? String(cause.code)
      : "";
  if (
    code.includes("operation-not-allowed") ||
    code.includes("configuration-not-found")
  ) {
    return "Penyimpanan cloud menunggu aktivasi akses anonim Firebase. Progres tetap aman di perangkat ini.";
  }
  if (code.includes("permission-denied")) {
    return "Penyimpanan cloud belum mendapat izin. Progres tetap aman di perangkat ini.";
  }
  return "Penyimpanan cloud belum tersambung. Progres tetap aman di perangkat ini.";
}

export default function SetapakPrototype() {
  const [screen, setScreen] = useState<Screen>("splash");
  const [authUserId, setAuthUserId] = useState<string | null>(null);
  const [authEmail, setAuthEmail] = useState("");
  const [childId, setChildId] = useState<string | null>(null);
  const [cloudUserId, setCloudUserId] = useState<string | null>(null);
  const [parentMode, setParentMode] = useState<"setup" | "unlock">("setup");
  const [pin, setPin] = useState("1234");
  const [childName, setChildName] = useState("Aira");
  const [age, setAge] = useState(4);
  const [assessmentIndex, setAssessmentIndex] = useState(0);
  const [assessmentSignals, setAssessmentSignals] = useState<boolean[]>([]);
  const [missionId, setMissionId] = useState(0);
  const [completed, setCompleted] = useState<number[]>([]);
  const [selectedLetter, setSelectedLetter] = useState("A");
  const [lettersCompleted, setLettersCompleted] = useState<string[]>([]);
  const [accountLoading, setAccountLoading] = useState(LOGIN_ENABLED);
  const [saving, setSaving] = useState(false);
  const [dataError, setDataError] = useState("");
  const [profileError, setProfileError] = useState("");
  const [assessmentError, setAssessmentError] = useState("");

  const mission = missions[missionId];

  const loadAccountData = useCallback(
    async (userId: string, email: string | null) => {
      setAccountLoading(true);
      setAuthUserId(userId);
      setAuthEmail(email ?? "");
      setDataError("");

      try {
        const supabase = getSupabaseBrowserClient();
        const childResult = await supabase
          .from("children")
          .select("id,nickname,age")
          .eq("parent_id", userId)
          .order("created_at", { ascending: true })
          .limit(1)
          .maybeSingle();

        if (childResult.error) throw childResult.error;
        if (!childResult.data) {
          setChildId(null);
          setCompleted([]);
          setAssessmentSignals([]);
          return false;
        }

        const child = childResult.data;
        setChildId(child.id);
        setChildName(child.nickname);
        setAge(child.age);

        const [assessmentResult, missionResult] = await Promise.all([
          supabase
            .from("assessment_results")
            .select("signals")
            .eq("child_id", child.id)
            .order("completed_at", { ascending: false })
            .limit(1)
            .maybeSingle(),
          supabase
            .from("mission_attempts")
            .select("mission_id")
            .eq("child_id", child.id)
            .eq("curriculum_version", 2)
            .eq("status", "completed"),
        ]);

        if (assessmentResult.error) throw assessmentResult.error;
        if (missionResult.error) throw missionResult.error;

        const signals = assessmentResult.data?.signals;
        setAssessmentSignals(Array.isArray(signals) ? signals : []);
        setCompleted(
          (missionResult.data ?? []).map(
            (attempt: { mission_id: number }) => attempt.mission_id,
          ),
        );
        return true;
      } finally {
        setAccountLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    if (!LOGIN_ENABLED) {
      setAccountLoading(false);
      return;
    }

    let active = true;
    const supabase = getSupabaseBrowserClient();

    async function restoreSession() {
      const result = await supabase.auth.getSession();
      if (!active) return;
      if (result.error) {
        setDataError(result.error.message);
        setAccountLoading(false);
        return;
      }
      if (!result.data.session?.user) {
        setAccountLoading(false);
        return;
      }

      const user = result.data.session.user;
      try {
        await loadAccountData(user.id, user.email ?? null);
      } catch (cause) {
        setDataError(
          dataMessage(cause, "Data akun belum berhasil dimuat."),
        );
      }
    }

    void restoreSession();
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event: AuthChangeEvent) => {
      if (event === "SIGNED_OUT" && active) {
        setAuthUserId(null);
        setAuthEmail("");
        setChildId(null);
        setCompleted([]);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [loadAccountData]);

  useEffect(() => {
    if (LOGIN_ENABLED || typeof window === "undefined") return;

    try {
      const saved = JSON.parse(
        window.localStorage.getItem(LOCAL_MISSION_PROGRESS_KEY) ?? "[]",
      );
      setCompleted(
        Array.isArray(saved)
          ? saved.filter(
              (value): value is number =>
                Number.isInteger(value) && value >= 0 && value < missions.length,
            )
          : [],
      );
    } catch {
      setCompleted([]);
    }
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const storageKey = `setapak-letter-progress:${childId ?? "local"}`;
    try {
      const saved = JSON.parse(window.localStorage.getItem(storageKey) ?? "[]");
      setLettersCompleted(
        Array.isArray(saved)
          ? saved.filter(
              (value): value is string =>
                typeof value === "string" &&
                letterPacks.some((pack) => pack.letter === value),
            )
          : [],
      );
    } catch {
      setLettersCompleted([]);
    }
  }, [childId]);

  useEffect(() => {
    if (!LOGIN_ENABLED || !childId) return;
    let active = true;

    async function loadLetterProgress() {
      const result = await getSupabaseBrowserClient()
        .from("letter_attempts")
        .select("letter")
        .eq("child_id", childId)
        .eq("status", "completed");
      if (!active || result.error) return;
      const remoteLetters = (result.data ?? [])
        .map((row: { letter: string }) => row.letter)
        .filter((letter: string) =>
          letterPacks.some((pack) => pack.letter === letter),
        );
      setLettersCompleted((previous) =>
        Array.from(new Set([...previous, ...remoteLetters])),
      );
    }

    void loadLetterProgress();
    return () => {
      active = false;
    };
  }, [childId]);

  useEffect(() => {
    if (LOGIN_ENABLED || typeof window === "undefined") return;
    let active = true;

    async function connectCloudData() {
      try {
        const userId = await ensureAnonymousFirebaseUser();
        const cloud = await loadSetapakCloudState(userId);
        if (!active) return;

        const localMissionsRaw = JSON.parse(
          window.localStorage.getItem(LOCAL_MISSION_PROGRESS_KEY) ?? "[]",
        );
        const localLettersRaw = JSON.parse(
          window.localStorage.getItem("setapak-letter-progress:local") ?? "[]",
        );
        const localMissionIds = Array.isArray(localMissionsRaw)
          ? localMissionsRaw.filter(
              (value): value is number =>
                Number.isInteger(value) && value >= 0 && value < missions.length,
            )
          : [];
        const localLetters = Array.isArray(localLettersRaw)
          ? localLettersRaw.filter(
              (value): value is string =>
                typeof value === "string" &&
                letterPacks.some((pack) => pack.letter === value),
            )
          : [];
        const mergedMissions = Array.from(
          new Set([...localMissionIds, ...cloud.completedMissions]),
        );
        const mergedLetters = Array.from(
          new Set([...localLetters, ...cloud.completedLetters]),
        );
        const nextName = cloud.nickname || childName;
        const nextAge = cloud.age || age;

        setCloudUserId(userId);
        setChildName(nextName);
        setAge(nextAge);
        setCompleted(mergedMissions);
        setLettersCompleted(mergedLetters);
        window.localStorage.setItem(
          LOCAL_MISSION_PROGRESS_KEY,
          JSON.stringify(mergedMissions),
        );
        window.localStorage.setItem(
          "setapak-letter-progress:local",
          JSON.stringify(mergedLetters),
        );

        await migrateLocalProgressToFirestore(userId, {
          nickname: nextName,
          age: nextAge,
          missions: mergedMissions
            .map((id) => missions[id])
            .filter((item): item is Mission => Boolean(item)),
          letters: mergedLetters,
        });
      } catch (cause) {
        if (active) setDataError(cloudDataMessage(cause));
      }
    }

    void connectCloudData();
    return () => {
      active = false;
    };
  }, []);

  function goTo(next: Screen) {
    setScreen(next);
  }

  async function handleAuthenticated(userId: string, email: string | null) {
    try {
      const hasChild = await loadAccountData(userId, email);
      setParentMode(hasChild ? "unlock" : "setup");
      goTo(hasChild ? "home" : "parentPin");
    } catch (cause) {
      const message = dataMessage(cause, "Data akun belum berhasil dimuat.");
      setDataError(message);
      throw new Error(message);
    }
  }

  async function saveProfile() {
    if (!authUserId) {
      setProfileError("Silakan masuk ke akun orang tua terlebih dahulu.");
      return;
    }

    setSaving(true);
    setProfileError("");
    try {
      const supabase = getSupabaseBrowserClient();
      const values = {
        parent_id: authUserId,
        nickname: childName.trim(),
        age,
        updated_at: new Date().toISOString(),
      };
      const result = childId
        ? await supabase
            .from("children")
            .update(values)
            .eq("id", childId)
            .eq("parent_id", authUserId)
            .select("id")
            .single()
        : await supabase.from("children").insert(values).select("id").single();

      if (result.error) throw result.error;
      setChildId(result.data.id);
      setAssessmentIndex(0);
      setAssessmentSignals([]);
      goTo("assessment");
    } catch (cause) {
      setProfileError(dataMessage(cause, "Profil belum berhasil disimpan."));
    } finally {
      setSaving(false);
    }
  }

  async function handleAssessment(correct: boolean) {
    if (assessmentIndex < assessmentTasks.length - 1) {
      setAssessmentSignals((previous) => [...previous, correct]);
      setAssessmentIndex((previous) => previous + 1);
      return;
    }

    if (!authUserId || !childId) {
      setAssessmentError("Profil anak belum tersambung ke akun.");
      return;
    }

    setSaving(true);
    setAssessmentError("");
    const signals = [...assessmentSignals, correct];
    try {
      const supabase = getSupabaseBrowserClient();
      const result = await supabase.from("assessment_results").insert({
        child_id: childId,
        parent_id: authUserId,
        signals,
        correct_count: signals.filter(Boolean).length,
      });
      if (result.error) throw result.error;
      setAssessmentSignals(signals);
      goTo("home");
    } catch (cause) {
      setAssessmentError(
        dataMessage(cause, "Hasil asesmen belum berhasil disimpan."),
      );
    } finally {
      setSaving(false);
    }
  }

  function startMission(id: number) {
    setMissionId(id);
    goTo("activity");
  }

  function startLetter(letter: string) {
    setSelectedLetter(letter);
    goTo("letterLesson");
  }

  function completeLetter(letter: string) {
    setLettersCompleted((previous) => {
      const next = previous.includes(letter)
        ? previous
        : [...previous, letter];
      if (typeof window !== "undefined") {
        const storageKey = `setapak-letter-progress:${childId ?? "local"}`;
        window.localStorage.setItem(storageKey, JSON.stringify(next));
      }
      return next;
    });

    if (!LOGIN_ENABLED) {
      void (async () => {
        const userId = cloudUserId ?? (await ensureAnonymousFirebaseUser());
        setCloudUserId(userId);
        await saveSetapakLetter(userId, letter);
      })().catch((cause) => setDataError(cloudDataMessage(cause)));
    } else if (authUserId && childId) {
      void getSupabaseBrowserClient()
        .from("letter_attempts")
        .upsert(
          {
            child_id: childId,
            parent_id: authUserId,
            letter,
            status: "completed",
            recognized: true,
            sound_practiced: true,
            traced_upper: true,
            traced_lower: true,
            recording_tried: true,
            completed_at: new Date().toISOString(),
          },
          { onConflict: "child_id,letter" },
        );
    }
  }

  async function finishRealWorld() {
    if (!LOGIN_ENABLED) {
      setCompleted((previous) => {
        const next = previous.includes(missionId)
          ? previous
          : [...previous, missionId];
        if (typeof window !== "undefined") {
          window.localStorage.setItem(
            LOCAL_MISSION_PROGRESS_KEY,
            JSON.stringify(next),
          );
        }
        return next;
      });
      try {
        const userId = cloudUserId ?? (await ensureAnonymousFirebaseUser());
        setCloudUserId(userId);
        await saveSetapakMission(userId, mission);
      } catch (cause) {
        setDataError(cloudDataMessage(cause));
      }
      goTo("reward");
      return;
    }

    if (!authUserId || !childId) {
      setDataError("Profil anak belum tersambung ke akun.");
      return;
    }

    setSaving(true);
    setDataError("");
    try {
      const supabase = getSupabaseBrowserClient();
      const result = await supabase.from("mission_attempts").upsert(
        {
          child_id: childId,
          parent_id: authUserId,
          mission_id: missionId,
          mission_code: mission.code,
          curriculum_version: 2,
          world_id: mission.worldId,
          mission_level: mission.level,
          reflection_status: "growing",
          status: "completed",
          completed_at: new Date().toISOString(),
        },
        {
          onConflict: "child_id,curriculum_version,mission_id",
        },
      );
      if (result.error) throw result.error;
      setCompleted((previous) =>
        previous.includes(missionId) ? previous : [...previous, missionId],
      );
      goTo("reward");
    } catch (cause) {
      setDataError(dataMessage(cause, "Progres misi belum tersimpan."));
    } finally {
      setSaving(false);
    }
  }

  function openParent() {
    setParentMode("unlock");
    goTo("parentPin");
  }

  async function deleteChildData() {
    if (
      typeof window !== "undefined" &&
      !window.confirm(
        "Hapus profil anak, hasil asesmen, dan seluruh progres misi?",
      )
    ) {
      return;
    }

    if (!LOGIN_ENABLED) {
      setSaving(true);
      setDataError("");
      try {
        const userId = cloudUserId ?? (await ensureAnonymousFirebaseUser());
        await clearSetapakCloudData(userId);
        setCloudUserId(userId);
      } catch (cause) {
        setDataError(cloudDataMessage(cause));
        setSaving(false);
        return;
      }
      if (typeof window !== "undefined") {
        window.localStorage.removeItem(LOCAL_MISSION_PROGRESS_KEY);
        window.localStorage.removeItem("setapak-letter-progress:local");
      }
      setChildName("Aira");
      setAge(4);
      setAssessmentIndex(0);
      setAssessmentSignals([]);
      setCompleted([]);
      setLettersCompleted([]);
      setSaving(false);
      goTo("home");
      return;
    }

    if (!authUserId || !childId) return;

    setSaving(true);
    setDataError("");
    try {
      const supabase = getSupabaseBrowserClient();
      const result = await supabase
        .from("children")
        .delete()
        .eq("id", childId)
        .eq("parent_id", authUserId);
      if (result.error) throw result.error;
      if (typeof window !== "undefined") {
        window.localStorage.removeItem(
          `setapak-letter-progress:${childId}`,
        );
      }
      setChildId(null);
      setChildName("Aira");
      setAge(4);
      setAssessmentIndex(0);
      setAssessmentSignals([]);
      setCompleted([]);
      setLettersCompleted([]);
      setParentMode("setup");
      goTo("profile");
    } catch (cause) {
      setDataError(dataMessage(cause, "Data anak belum berhasil dihapus."));
    } finally {
      setSaving(false);
    }
  }

  async function signOut() {
    setSaving(true);
    setDataError("");
    try {
      const result = await getSupabaseBrowserClient().auth.signOut();
      if (result.error) throw result.error;
      setAuthUserId(null);
      setAuthEmail("");
      setChildId(null);
      setChildName("Aira");
      setAge(4);
      setAssessmentIndex(0);
      setAssessmentSignals([]);
      setCompleted([]);
      setLettersCompleted([]);
      goTo("auth");
    } catch (cause) {
      setDataError(dataMessage(cause, "Belum berhasil keluar dari akun."));
    } finally {
      setSaving(false);
    }
  }

  let content: React.ReactNode;

  if (screen === "splash") {
    content = (
      <SplashScreen
        onNext={() => {
          if (!LOGIN_ENABLED) {
            goTo("home");
          } else if (!authUserId) {
            goTo("auth");
          } else if (childId) {
            goTo("home");
          } else {
            setParentMode("setup");
            goTo("parentPin");
          }
        }}
      />
    );
  } else if (screen === "auth") {
    content = <AuthScreen onAuthenticated={handleAuthenticated} />;
  } else if (screen === "parentPin") {
    content = (
      <ParentPinScreen
        savedPin={pin}
        mode={parentMode}
        onBack={() => goTo(parentMode === "setup" ? "auth" : "home")}
        onSuccess={(value) => {
          if (parentMode === "setup") {
            setPin(value);
            goTo("profile");
          } else {
            goTo("dashboard");
          }
        }}
      />
    );
  } else if (screen === "profile") {
    content = (
      <ProfileScreen
        name={childName}
        age={age}
        onName={setChildName}
        onAge={setAge}
        saving={saving}
        error={profileError}
        onBack={() => {
          setParentMode("setup");
          goTo("parentPin");
        }}
        onNext={saveProfile}
      />
    );
  } else if (screen === "assessment") {
    content = (
      <AssessmentScreen
        index={assessmentIndex}
        onAnswer={handleAssessment}
        onBack={() => goTo("profile")}
        saving={saving}
        error={assessmentError}
      />
    );
  } else if (screen === "home") {
    content = (
      <HomeScreen
        name={childName}
        age={age}
        completed={completed}
        lettersCompleted={lettersCompleted}
        onMission={startMission}
        onMap={() => goTo("map")}
        onLetters={() => goTo("letterGarden")}
        onParent={openParent}
      />
    );
  } else if (screen === "map") {
    content = (
      <MapScreen
        completed={completed}
        selected={missionId}
        age={age}
        onSelect={startMission}
        onBack={() => goTo("home")}
      />
    );
  } else if (screen === "letterGarden") {
    content = (
      <LetterGardenScreen
        name={childName}
        completed={lettersCompleted}
        selectedLetter={selectedLetter}
        onSelect={startLetter}
        onBack={() => goTo("home")}
      />
    );
  } else if (screen === "letterLesson") {
    const pack =
      letterPacks.find((item) => item.letter === selectedLetter) ??
      letterPacks[0];
    content = (
      <LetterLessonScreen
        key={`letter-${pack.letter}`}
        pack={pack}
        childName={childName}
        onBack={() => goTo("letterGarden")}
        onComplete={completeLetter}
        onGarden={() => goTo("letterGarden")}
      />
    );
  } else if (screen === "activity") {
    content = (
      <ActivityScreen
        key={`mission-${missionId}`}
        mission={mission}
        onComplete={() => goTo("realWorld")}
        onBack={() => goTo("map")}
      />
    );
  } else if (screen === "realWorld") {
    content = (
      <RealWorldScreen
        key={`world-${missionId}`}
        mission={mission}
        onComplete={finishRealWorld}
        onBack={() => goTo("activity")}
      />
    );
  } else if (screen === "reward") {
    content = (
      <RewardScreen
        name={childName}
        mission={mission}
        completedCount={completed.length}
        onDone={() => goTo("home")}
      />
    );
  } else if (screen === "dashboard") {
    content = (
      <DashboardScreen
        name={childName}
        completed={completed}
        lettersCompleted={lettersCompleted}
        onReport={() => goTo("weeklyReport")}
        onSettings={() => goTo("settings")}
        onBack={() => goTo("home")}
      />
    );
  } else if (screen === "weeklyReport") {
    content = (
      <WeeklyReportScreen
        name={childName}
        completed={completed}
        lettersCompleted={lettersCompleted}
        onBack={() => goTo("dashboard")}
      />
    );
  } else {
    content = (
      <SettingsScreen
        onBack={() => goTo("dashboard")}
        onReset={deleteChildData}
        onSignOut={signOut}
        showSignOut={LOGIN_ENABLED}
        busy={saving}
      />
    );
  }

  return (
    <main
      className="setapak-live-app"
      aria-label="Aplikasi belajar SETAPAK"
      aria-busy={accountLoading || saving}
    >
      <section className="setapak-live-screen">
        <div className="ambient-sparkles" aria-hidden="true">
          {Array.from({ length: 10 }, (_, index) => (
            <span key={index}>{index % 3 === 0 ? "★" : "•"}</span>
          ))}
        </div>
        {dataError ? (
          <div className="sync-toast" role="alert">
            {dataError}
            <button
              type="button"
              onClick={() => setDataError("")}
              aria-label="Tutup pesan"
            >
              ×
            </button>
          </div>
        ) : null}
        {content}
      </section>
    </main>
  );
}
