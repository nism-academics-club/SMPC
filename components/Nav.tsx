import Image from "next/image";

export function Nav() {
  return (
    <header className="absolute top-0 left-0 right-0 z-30">
      <div className="px-4 md:px-6 py-4 flex items-center justify-between">
        <a href="#top" className="flex items-center text-white">
          <span className="inline-flex h-12 items-center justify-center rounded-md bg-white px-2 py-1 shadow-md">
            <Image
              src="/hero/nism-logo.png"
              alt="NISM"
              width={120}
              height={36}
              className="h-9 w-auto"
              priority
            />
          </span>
        </a>
        <nav className="hidden md:flex items-center gap-7 text-sm text-white/85 pr-2 md:pr-6">
          <a href="#about" className="hover:text-white">About</a>
          <a href="#committee" className="hover:text-white">Committee</a>
          <a href="#advisor" className="hover:text-white">Advisor</a>
          <a href="#flashcards" className="hover:text-white">Live Indicators</a>
          <a href="#meetings" className="hover:text-white">Meeting Records</a>
          <a href="#framework" className="hover:text-white">Framework</a>
        </nav>
      </div>
    </header>
  );
}
