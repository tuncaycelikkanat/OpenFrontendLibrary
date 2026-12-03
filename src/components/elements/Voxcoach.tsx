"use client"

// to its exact rendered output (looping video + poster). Zero dependencies:
// one <video> that fills its parent. Drop it behind or inside your content:
// <div className="relative h-96"><AsciiArt className="absolute inset-0" /></div>
// Remix the source recipe (styles, animation, palette) in the editor:
export function AsciiArt({ className }: { className?: string }) {
  return (
    <video
      className={className}
      src={"/assets/22dcd30f-5986-403c-9792-ebea534fc9b7.mp4"}
      poster={"/assets/ec9f2d26-d732-451c-bae0-c3961ad1b3d6.webp"}
      autoPlay
      loop
      muted
      playsInline
      aria-label={"voxcoach — animated ASCII art"}
      style={{
        display: "block",
        width: "100%",
        height: "100%",
        objectFit: "cover",
      }}
    />
  )
}
export default function VoxcoachWrapper() {
  return (
    <div className="flex items-center justify-center min-h-[400px] w-full bg-black text-white p-8">
      <AsciiArt />
    </div>
  );
}
