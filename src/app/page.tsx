import Image from "next/image";
import { GameApp } from "@/components/game-app";

export default function Home() {
  return (
    <main>
      <header className="brand-lockup">
        <h1 aria-label="RISKander">
          <Image
            alt="RISKander — circular airflows around a diamond-shaped plate heat exchanger"
            className="brand-lockup__logo"
            height={260}
            priority
            src="/brand/riskander-logo.svg"
            unoptimized
            width={920}
          />
        </h1>
        <p>Juhendatud lauamäng riskide kaardistamiseks.</p>
      </header>
      <GameApp />
    </main>
  );
}
