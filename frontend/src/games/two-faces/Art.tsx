import { TwoFaceCard } from "./Card";

export default function TwoFacesArt() {
  return (
    <div className="flex h-full w-full items-center justify-center gap-6">
      <div className="-rotate-6">
        <TwoFaceCard front={3} back={9} side="back" />
      </div>
      <div className="rotate-6">
        <TwoFaceCard front={8} back={null} />
      </div>
    </div>
  );
}
