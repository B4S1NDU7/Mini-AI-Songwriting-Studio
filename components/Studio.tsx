"use client";

import {
  ArrowDownToLine,
  ArrowRight,
  AudioLines,
  Check,
  ChevronDown,
  Clock3,
  FileMusic,
  LoaderCircle,
  LogOut,
  Music2,
  PenLine,
  Plus,
  Sparkles,
  WandSparkles,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import type { GenerationRow, PublicUser } from "@/lib/db";

type Props = { initialUser: PublicUser | null };
type GenerationKind = "lyrics" | "prompt";
type HistoryItem = GenerationRow;

const genres = ["Pop", "R&B", "Indie", "Hip-hop", "Rock", "Electronic", "Folk", "Jazz"];
const moods = ["Happy", "Sad", "Romantic", "Energetic", "Hopeful", "Dreamy", "Melancholic", "Playful", "Nostalgic"];
const instruments = ["Piano", "Acoustic guitar", "Synth", "Live drums", "Strings", "Bass"];
const meterBars = [14, 23, 12, 31, 19, 27, 11, 34, 17, 26, 13, 30, 18, 24, 10, 28, 16, 33, 12, 21, 15, 29, 11, 25, 17];

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric" }).format(new Date(value));
}

function Wordmark({ dark = false }: { dark?: boolean }) {
  return (
    <a className={`wordmark ${dark ? "wordmark-inverse" : ""}`} href="/" aria-label="Muse Song Lab home">
      <span className="wordmark-stamp"><Music2 size={16} /></span>
      <span className="wordmark-title">MUSE<span className="wordmark-slash">/</span></span>
      <span className="wordmark-subtitle">SONG<br />LAB</span>
    </a>
  );
}

function CreditMeter({ balance }: { balance: number }) {
  return (
    <div className="credit-readout" aria-label={`${balance} credits remaining`}>
      <div className="credit-readout-top"><span>SPARKS</span><strong>{String(balance).padStart(2, "0")}<i>/10</i></strong></div>
      <div className="credit-blocks" aria-hidden="true">
        {Array.from({ length: 10 }, (_, index) => <i className={index < balance ? "block-lit" : ""} key={index} />)}
      </div>
    </div>
  );
}

function AuthScreen({ onAuthenticated }: { onAuthenticated: (user: PublicUser) => void }) {
  const [mode, setMode] = useState<"register" | "login">("register");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [adultConfirmed, setAdultConfirmed] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/auth/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, ...(mode === "register" ? { adultConfirmed } : {}) }),
      });
      const payload = (await response.json()) as { user?: PublicUser; error?: string };
      if (!response.ok || !payload.user) throw new Error(payload.error ?? "Unable to sign in.");
      onAuthenticated(payload.user);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="gate">
      <header className="gate-header">
        <Wordmark />
        <div className="gate-edition"><span>INDEPENDENT SOUND DEPT.</span><span>ISSUE NO. 001 <i>●</i> OPEN EDITION</span></div>
      </header>

      <div className="gate-layout">
        <section className="gate-poster">
          <div className="poster-topline"><span>THE EVERYDAY SONG MACHINE</span><span>18+ / SIDE A</span></div>
          <div className="poster-copy">
            <span className="poster-kicker"><i /> A PLACE FOR THE HALF-FORMED THOUGHT</span>
            <h1>Take a feeling.<br /><span>Leave with a song.</span></h1>
            <p>Start with a voice memo in your head.<br />Leave with something worth keeping.</p>
            <div className="poster-signoff"><span>NO. 001</span><span>WORDS / RHYTHM / FEELING</span></div>
          </div>
          <div className="poster-record" aria-hidden="true">
            <div className="record-grooves"><div className="record-label"><span>M</span><small>33⅓<br />RPM</small></div></div>
            <div className="record-arm"><span /></div>
          </div>
          <div className="poster-edge"><span>FIELD NOTES FOR PEOPLE WHO MAKE THINGS</span><span>EST. WHENEVER YOU START</span></div>
        </section>

        <section className="gate-console">
          <div className="console-topline"><span>{mode === "register" ? "NEW SESSION / 01" : "RETURNING SESSION / 02"}</span><span className="console-status"><i /> {mode === "register" ? "SET UP YOUR DECK" : "DECK READY"}</span></div>
          <div className="console-heading">
            <span className="console-index">{mode === "register" ? "A" : "B"}</span>
            <div>
              <span className="field-overline">YOUR PRIVATE WORKSPACE</span>
              <h2>{mode === "register" ? <>Make your<br />first take.</> : <>Back to<br />the room.</>}</h2>
            </div>
          </div>
          <p className="console-intro">{mode === "register" ? "Ten sparks to start. No perfect first drafts required." : "The good idea is still here. Pick up where you left off."}</p>

          <form className="gate-form" onSubmit={submit}>
            <label htmlFor="auth-email"><span>01</span> EMAIL ADDRESS</label>
            <input id="auth-email" type="email" autoComplete="email" placeholder="you@somewhere.com" value={email} onChange={(event) => setEmail(event.target.value)} required maxLength={254} />
            <label htmlFor="auth-password"><span>02</span> PASSWORD</label>
            <input id="auth-password" type="password" autoComplete={mode === "register" ? "new-password" : "current-password"} placeholder={mode === "register" ? "At least 8 characters" : "Your password"} value={password} onChange={(event) => setPassword(event.target.value)} required minLength={mode === "register" ? 8 : 1} maxLength={72} />
            {mode === "register" && <label className="age-confirm"><input type="checkbox" checked={adultConfirmed} onChange={(event) => setAdultConfirmed(event.target.checked)} required /><span>I confirm I am 18 or older.</span></label>}
            {error && <p className="gate-error" role="alert"><X size={15} />{error}</p>}
            <button className="gate-submit" type="submit" disabled={busy}>
              <span className="submit-index">{busy ? <LoaderCircle className="spin" size={16} /> : mode === "register" ? "01" : "02"}</span>
              <span>{mode === "register" ? "Create your studio" : "Sign in to your studio"}</span>
              <ArrowRight size={18} />
            </button>
          </form>

          <div className="gate-switch">
            <span>{mode === "register" ? "ALREADY HAVE A SESSION?" : "FIRST TIME IN THE ROOM?"}</span>
            <button type="button" onClick={() => { setError(""); setMode(mode === "register" ? "login" : "register"); }}>
              {mode === "register" ? "Sign in instead" : "Make a new account"}
            </button>
          </div>
          <p className="gate-privacy"><span>!</span> Prompts are sent to the AI provider configured by the studio. Avoid sensitive details.</p>
          <div className="console-screws" aria-hidden="true"><i /><i /><i /><i /></div>
        </section>
      </div>
      <footer className="gate-footer"><span>MUSE / SONG LAB</span><span>MAKE SOMETHING BEFORE YOU’RE READY.</span><span>INDEPENDENT BY DESIGN <b>✳</b></span></footer>
    </main>
  );
}

export function Studio({ initialUser }: Props) {
  const [user, setUser] = useState<PublicUser | null>(initialUser);
  const [kind, setKind] = useState<GenerationKind>("lyrics");
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [selected, setSelected] = useState<HistoryItem | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [copied, setCopied] = useState(false);
  const [topic, setTopic] = useState("");
  const [genre, setGenre] = useState("Indie");
  const [mood, setMood] = useState("Dreamy");
  const [language, setLanguage] = useState("English");
  const [customLanguage, setCustomLanguage] = useState("");
  const [vocalStyle, setVocalStyle] = useState("Warm, intimate lead");
  const [energy, setEnergy] = useState("Mid-tempo");
  const [selectedInstruments, setSelectedInstruments] = useState<string[]>(["Piano", "Synth"]);

  const output = selected;
  const cost = kind === "lyrics" ? 5 : 2;
  const availableCredits = user ? Math.max(0, user.credits - user.reservedCredits) : 0;
  const displayName = useMemo(() => user?.email.split("@")[0] ?? "", [user]);
  const refreshHistory = useCallback(async () => {
    const response = await fetch("/api/history", { cache: "no-store" });
    if (!response.ok) return;
    const payload = (await response.json()) as { generations: HistoryItem[] };
    setHistory(payload.generations);
  }, []);

  useEffect(() => {
    if (user) void refreshHistory();
  }, [user, refreshHistory]);

  if (!user) return <AuthScreen onAuthenticated={setUser} />;

  async function submitGeneration(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");

    const payload = kind === "lyrics"
      ? { kind, topic, genre, mood, language: language === "Other" ? customLanguage.trim() : language }
      : { kind, idea: topic, genre, mood, instruments: selectedInstruments, vocalStyle, energy };
    try {
      const response = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = (await response.json()) as {
        error?: string;
        code?: string;
        generation?: HistoryItem;
        credits?: number;
        reservedCredits?: number;
      };
      if (!response.ok || !result.generation) {
        if (result.code === "INSUFFICIENT_CREDITS") setNotice("Not enough sparks for this take. Save them for another idea.");
        throw new Error(result.error ?? "We couldn't create that just now.");
      }

      setSelected(result.generation);
      setHistory((previous) => [result.generation!, ...previous.filter((item) => item.id !== result.generation!.id)]);
      setUser((previous) => previous ? {
        ...previous,
        credits: result.credits ?? previous.credits,
        reservedCredits: result.reservedCredits ?? previous.reservedCredits,
      } : previous);
      setNotice(kind === "lyrics" ? "Take recorded. Keep the line that sounds like you." : "Sound brief printed. Make some noise with it.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    setHistory([]);
    setSelected(null);
  }

  async function copyOutput() {
    if (!output) return;
    try {
      await navigator.clipboard.writeText(output.content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setError("Clipboard access was blocked. Select and copy the text instead.");
    }
  }

  function downloadOutput() {
    if (!output) return;
    const file = new Blob([output.content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${output.kind === "lyrics" ? "lyrics" : "music-prompt"}-${output.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40)}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  }

  function toggleInstrument(instrument: string) {
    setSelectedInstruments((current) => {
      if (current.includes(instrument)) return current.length > 1 ? current.filter((item) => item !== instrument) : current;
      return current.length < 8 ? [...current, instrument] : current;
    });
  }

  return (
    <main className="song-lab">
      <header className="lab-header">
        <Wordmark />
        <nav className="lab-nav" aria-label="Studio sections">
          <a href="#workbench"><span>01</span> MAKE A TAKE</a>
          <a href="#archive"><span>02</span> TAPE ARCHIVE <i>{history.length}</i></a>
        </nav>
        <div className="lab-operator">
          <CreditMeter balance={availableCredits} />
          <button className="operator-signout" type="button" onClick={signOut} aria-label={`Sign out ${displayName}`}>
            <span className="operator-avatar">{displayName.slice(0, 1).toUpperCase()}</span>
            <span className="operator-name">{displayName}<small>LEAVE THE ROOM</small></span>
            <LogOut size={15} />
          </button>
        </div>
      </header>

      <section className="poster-hero">
        <div className="hero-serial"><span>AN EVERYDAY SONG MACHINE</span><span>VOL. 01 <i>●</i> STEREO</span></div>
        <div className="hero-body">
          <div className="hero-copy">
            <span className="hero-overline"><i /> THE FIRST TAKE IS THE POINT</span>
            <h1>Say it<br /><em>sideways.</em></h1>
            <p>Turn the thing you can’t quite say<br />into something you can sing.</p>
            <a className="hero-cue" href="#workbench"><span>↓</span> DROP YOUR FIRST NOTE</a>
          </div>
          <div className="hero-illustration" aria-hidden="true">
            <div className="hero-disc"><div className="disc-ring ring-one" /><div className="disc-ring ring-two" /><div className="disc-ring ring-three" /><div className="disc-center"><span>M</span><small>33⅓<br />RPM</small></div><i className="disc-hole" /></div>
            <div className="hero-tonearm"><i /><span /></div>
            <div className="hero-wave">{meterBars.map((height, index) => <i key={index} style={{ height: `${height * 2}px` }} />)}</div>
            <span className="hero-spec">45° / 01:32 / A-SIDE</span>
          </div>
        </div>
        <div className="hero-edge"><span>WORDS / RHYTHM / FEELING</span><span>PRESS PLAY BEFORE YOU’RE READY <b>↘</b></span></div>
      </section>

      <section className="process-picker" aria-label="Choose a generation mode">
        <div className="section-ruler"><span>01 — PICK A PROCESS</span><span>TWO WAYS INTO A SONG</span></div>
        <div className="process-options" role="tablist" aria-label="Creative tools">
          <button className={`process-option ${kind === "lyrics" ? "process-active" : ""}`} type="button" role="tab" aria-selected={kind === "lyrics"} onClick={() => { setKind("lyrics"); setError(""); setNotice(""); }}>
            <span className="process-number">A<span>/01</span></span>
            <span className="process-label"><PenLine size={17} /> WORDS FIRST</span>
            <span className="process-desc">Write a lyric from a feeling</span>
            <span className="process-cost">− 05 SPARKS</span>
            <ArrowRight className="process-arrow" size={18} />
          </button>
          <button className={`process-option ${kind === "prompt" ? "process-active" : ""}`} type="button" role="tab" aria-selected={kind === "prompt"} onClick={() => { setKind("prompt"); setError(""); setNotice(""); }}>
            <span className="process-number">B<span>/02</span></span>
            <span className="process-label"><AudioLines size={17} /> SOUND FIRST</span>
            <span className="process-desc">Build a brief for the music</span>
            <span className="process-cost">− 02 SPARKS</span>
            <ArrowRight className="process-arrow" size={18} />
          </button>
        </div>
      </section>

      <div className="workbench" id="workbench">
        <section className="input-desk" aria-label="Generation input">
          <div className="desk-heading">
            <div className="desk-index">{kind === "lyrics" ? "01" : "02"}<span>IN</span></div>
            <div><span className="field-overline">CAPTURE THE ROUGH NOTE</span><h2>{kind === "lyrics" ? "What’s the story?" : "What does it sound like?"}</h2></div>
            <span className="desk-light"><i /> INPUT OPEN</span>
          </div>
          <form className="song-form" onSubmit={submitGeneration}>
            <label className="field-label" htmlFor="song-topic"><span>01 / THE STARTING POINT</span><span>{topic.length} / 500</span></label>
            <textarea
              id="song-topic"
              className="note-input"
              placeholder={kind === "lyrics" ? "The voicemail you never sent. A town that feels smaller every year. Start anywhere…" : "A slow sunrise drive, windows down, feeling like the hard part is finally over…"}
              value={topic}
              onChange={(event) => setTopic(event.target.value)}
              maxLength={500}
              rows={4}
              required
            />
            <div className="input-after"><span>DON’T OVERTHINK THE FIRST LINE.</span><span>↳</span></div>

            <div className="form-rule"><span>02 / CHOOSE A PALETTE</span><i /></div>
            <div className="desk-fields">
              <div className="desk-field"><label htmlFor="genre">GENRE</label><div className="console-select"><select id="genre" value={genre} onChange={(event) => setGenre(event.target.value)}>{genres.map((value) => <option key={value}>{value}</option>)}</select><ChevronDown size={14} /></div></div>
              <div className="desk-field"><label htmlFor="mood">MOOD</label><div className="console-select"><select id="mood" value={mood} onChange={(event) => setMood(event.target.value)}>{moods.map((value) => <option key={value}>{value}</option>)}</select><ChevronDown size={14} /></div></div>
              {kind === "lyrics" ? (
                <>
                  <div className="desk-field"><label htmlFor="language">LANGUAGE</label><div className="console-select"><select id="language" value={language} onChange={(event) => setLanguage(event.target.value)}>{["English", "Spanish", "French", "Hindi", "Portuguese", "Japanese", "Korean", "Other"].map((value) => <option key={value}>{value}</option>)}</select><ChevronDown size={14} /></div></div>
                  {language === "Other" && <div className="desk-field"><label htmlFor="custom-language">YOUR LANGUAGE</label><input id="custom-language" className="console-input" value={customLanguage} onChange={(event) => setCustomLanguage(event.target.value)} placeholder="Type a language" maxLength={40} required /></div>}
                </>
              ) : (
                <>
                  <fieldset className="instrument-select"><legend>INSTRUMENTS / PICK A FEW</legend><div className="instrument-board">{instruments.map((instrument, index) => <button key={instrument} type="button" className={selectedInstruments.includes(instrument) ? "instrument-key key-on" : "instrument-key"} onClick={() => toggleInstrument(instrument)} aria-pressed={selectedInstruments.includes(instrument)}><span className="key-indicator" />{instrument}<span className="key-code">0{index + 1}</span></button>)}</div></fieldset>
                  <div className="desk-field"><label htmlFor="vocal-style">VOICE</label><div className="console-select"><select id="vocal-style" value={vocalStyle} onChange={(event) => setVocalStyle(event.target.value)}>{["Warm, intimate lead", "Airy and ethereal", "Powerful and soulful", "Spoken word", "No vocals", "Duo harmonies"].map((value) => <option key={value}>{value}</option>)}</select><ChevronDown size={14} /></div></div>
                  <div className="desk-field"><label htmlFor="energy">TEMPO / ENERGY</label><div className="console-select"><select id="energy" value={energy} onChange={(event) => setEnergy(event.target.value)}>{["Slow and spacious", "Mid-tempo", "Upbeat", "High energy", "Floating / ambient"].map((value) => <option key={value}>{value}</option>)}</select><ChevronDown size={14} /></div></div>
                </>
              )}
            </div>

            {error && <div className="desk-message message-error" role="alert"><X size={15} />{error}</div>}
            {notice && !error && <div className="desk-message message-success" role="status"><Check size={15} />{notice}</div>}
            <div className="desk-submit-row">
              <button className="record-button" type="submit" disabled={busy || topic.trim().length === 0 || (kind === "lyrics" && language === "Other" && !customLanguage.trim()) || availableCredits < cost}>
                <span className="record-button-icon">{busy ? <LoaderCircle className="spin" size={17} /> : <WandSparkles size={17} />}</span>
                <span>{busy ? "CUTTING A TAKE…" : kind === "lyrics" ? "MAKE THE LYRIC" : "PRINT THE SOUND BRIEF"}</span>
                <ArrowRight size={17} />
              </button>
              <span className="spend-note"><Sparkles size={13} /> COST / {String(cost).padStart(2, "0")}</span>
            </div>
          </form>
          <div className="desk-foot"><span>INPUT 01 <i>●</i> PRIVATE TO YOUR ACCOUNT</span><span>KEEP THE HAPPY ACCIDENTS</span></div>
        </section>

        <section className="output-deck" aria-live="polite">
          <div className="deck-header"><span><span className="deck-index">03</span> PLAYBACK DECK</span><span className={output ? "deck-ready" : "deck-waiting"}><i />{output ? "TAKE READY" : "NO TAPE LOADED"}</span></div>
          {output ? (
            <div className="deck-loaded">
              <div className="tape-label">
                <span className="tape-side">{output.kind === "lyrics" ? "SIDE A / LYRICS" : "SIDE B / SOUND BRIEF"} <i>·</i> {formatDate(output.created_at)}</span>
                <h2>{output.title}</h2>
                <span className="tape-rule" />
                <pre className="deck-text">{output.content}</pre>
                <div className="tape-footer"><span>RECORDED IN MUSE / SONG LAB</span><span>{output.credits_spent} SPARK{output.credits_spent === 1 ? "" : "S"}</span></div>
              </div>
              <div className="deck-actions">
                <button className="deck-action-primary" type="button" onClick={copyOutput}>{copied ? <Check size={15} /> : <Plus size={15} />}{copied ? "COPIED TO CLIPBOARD" : "COPY THE TAKE"}</button>
                <button className="deck-action-secondary" type="button" onClick={downloadOutput}><ArrowDownToLine size={15} /> SAVE .TXT</button>
                <button className="deck-close" type="button" onClick={() => setSelected(null)} aria-label="Unload take"><X size={16} /></button>
              </div>
              <p className="deck-disclaimer"><Sparkles size={13} /> FIRST DRAFT, HUMAN HANDS ON THE NEXT PASS.</p>
            </div>
          ) : (
            <div className="deck-empty">
              <div className="empty-label"><span>WAITING FOR INPUT</span><span>00:00 / 00:00</span></div>
              <div className="cassette" aria-hidden="true">
                <div className="cassette-label"><span>MUSE / BLANK TAPE</span><div className="cassette-reels"><i><b /></i><i><b /></i></div><div className="cassette-track" /><small>WRITE SOMETHING WORTH HEARING</small></div>
                <div className="cassette-screw screw-left" /><div className="cassette-screw screw-right" />
              </div>
              <div className="deck-empty-title"><span>THE PLAYBACK DECK</span><h2>Your next take<br />goes <em>right here.</em></h2></div>
              <div className="deck-meter" aria-hidden="true">{meterBars.slice(0, 19).map((height, index) => <i key={index} style={{ height: `${Math.max(4, height / 2)}px` }} />)}</div>
              <p>Make a note on the left.<br />We’ll keep the first take on tape.</p>
            </div>
          )}
          <div className="deck-bottom"><span><Clock3 size={13} /> AUTO-ARCHIVE ON</span><span>44.1 <i>KHZ</i></span></div>
        </section>
      </div>

      <section className="archive" id="archive">
        <div className="archive-heading">
          <div><span className="archive-overline">04 / THE CRATE</span><h2>Kept takes<span>.</span></h2></div>
          <div className="archive-meta"><span>{String(history.length).padStart(2, "0")} RECORD{history.length === 1 ? "" : "S"}</span><span>NEWEST FIRST <i>↘</i></span></div>
        </div>
        {history.length === 0 ? (
          <div className="crate-empty"><span className="crate-stamp"><FileMusic size={19} /></span><span>Nothing in the crate yet.</span><span className="crate-empty-note">Your first generation becomes a kept take.</span></div>
        ) : (
          <div className="crate-grid">{history.map((item, index) => (
            <button className={`crate-record ${selected?.id === item.id ? "crate-selected" : ""}`} type="button" key={item.id} onClick={() => setSelected(item)}>
              <span className="record-catalogue"><span>{String(history.length - index).padStart(2, "0")}</span><span>{item.kind === "lyrics" ? "A-SIDE" : "B-SIDE"}</span></span>
              <span className="crate-title">{item.title}</span>
              <span className="crate-detail"><span>{item.kind === "lyrics" ? <PenLine size={12} /> : <AudioLines size={12} />}{item.kind === "lyrics" ? "LYRIC SHEET" : "SOUND BRIEF"}</span><span>{formatDate(item.created_at)}</span></span>
              <span className="crate-bottom"><span>−{String(item.credits_spent).padStart(2, "0")} SPARKS</span><ArrowRight size={15} /></span>
            </button>
          ))}</div>
        )}
      </section>

      <footer className="lab-footer"><Wordmark dark /><span>THE BEST PART IS WHAT YOU CHANGE.</span><span>AI REQUESTS / SERVER-SIDE ONLY</span></footer>
    </main>
  );
}
