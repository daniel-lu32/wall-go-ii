"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useGame, subscribeLobby } from "@/lib/client";
import { setSound, soundOn } from "@/lib/sound";
import { Seal, Wordmark } from "./Logo";
import { AccountButton } from "./Account";
import { Button, Modal } from "./ui";

export function Nav() {
  const online = useGame((s) => s.lobby?.online);
  const conn = useGame((s) => s.conn);
  const path = usePathname();
  const [joinOpen, setJoinOpen] = useState(false);
  const [sound, setSoundState] = useState(false);
  const [menu, setMenu] = useState(false);

  useEffect(() => subscribeLobby(), []);
  useEffect(() => setSoundState(soundOn()), []);
  useEffect(() => setMenu(false), [path]);

  const link = (href: string, label: string) => (
    <Link
      href={href}
      className={`rounded-full px-3 py-1.5 font-display text-[13px] font-semibold tracking-wider transition hover:text-gold-100 ${
        path === href ? "text-gold-100" : "text-gold-300/80"
      }`}
    >
      {label}
    </Link>
  );

  return (
    <header className="sticky top-0 z-40 bg-leather shadow-[0_8px_24px_-12px_rgb(28_8_7/.8)]">
      <div className="h-px bg-gradient-to-r from-transparent via-gold-400/70 to-transparent" />
      <nav className="mx-auto flex h-16 max-w-7xl items-center gap-2 px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5" aria-label="Genius Games home">
          <Seal size={36} />
          <Wordmark className="hidden text-[17px] sm:inline" />
        </Link>
        <div className="ml-4 hidden items-center md:flex">
          {link("/", "Games")}
          {link("/leaderboard", "Leaderboard")}
          {link("/about", "About")}
        </div>
        <div className="ml-auto flex items-center gap-2">
          <span className="hidden items-center gap-1.5 rounded-full px-2 text-xs text-gold-200/80 sm:flex" title="Players online now">
            <span className={`size-2 rounded-full ${conn === "open" ? "bg-jade-400 shadow-[0_0_8px_#4fbf7f]" : "bg-ink-500"}`} />
            {conn === "open" ? `${online ?? 1} online` : "offline"}
          </span>
          <Button variant="ink" size="sm" onClick={() => setJoinOpen(true)}>
            Join room
          </Button>
          <button
            onClick={() => {
              setSound(!sound);
              setSoundState(!sound);
            }}
            className="hidden size-8 items-center justify-center rounded-full border border-gold-500/30 text-gold-200 hover:bg-white/5 sm:flex"
            aria-label={sound ? "Mute sounds" : "Turn sounds on"}
            title={sound ? "Sound on" : "Sound off"}
          >
            {sound ? (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 9v6h4l5 4V5L8 9H4Z" /><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11" strokeLinecap="round" /></svg>
            ) : (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 9v6h4l5 4V5L8 9H4Z" /><path d="m17 9 5 6M22 9l-5 6" strokeLinecap="round" /></svg>
            )}
          </button>
          <AccountButton />
          <button className="flex size-8 items-center justify-center rounded-full text-gold-200 md:hidden" onClick={() => setMenu(!menu)} aria-label="Menu">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 7h16M4 12h16M4 17h16" strokeLinecap="round" /></svg>
          </button>
        </div>
      </nav>
      {menu && (
        <div className="flex flex-col gap-1 border-t border-gold-500/20 px-4 py-3 md:hidden">
          {link("/", "Games")}
          {link("/leaderboard", "Leaderboard")}
          {link("/about", "About")}
        </div>
      )}
      <div className="h-px bg-gradient-to-r from-transparent via-gold-500/50 to-transparent" />
      <JoinDialog open={joinOpen} onClose={() => setJoinOpen(false)} />
    </header>
  );
}

export function JoinDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [code, setCode] = useState("");
  const router = useRouter();
  const go = () => {
    const c = code.trim().toUpperCase();
    if (c.length < 4) return;
    onClose();
    setCode("");
    router.push(`/room?code=${c}`);
  };
  return (
    <Modal open={open} onClose={onClose} title="Join a room">
      <p className="mb-4 text-sm text-ink-600">Enter the four-letter code your host shared.</p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          go();
        }}
        className="flex gap-2"
      >
        <input
          autoFocus
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/[^a-zA-Z]/g, "").slice(0, 4).toUpperCase())}
          placeholder="ABCD"
          className="h-12 w-full rounded-xl border border-paper-400 bg-white px-4 text-center font-display text-2xl font-bold tracking-[0.5em] text-ink-900 outline-none focus:border-gold-500"
          aria-label="Room code"
        />
        <Button variant="garnet" size="lg" type="submit" disabled={code.length < 4}>
          Join
        </Button>
      </form>
    </Modal>
  );
}
