import Image from "next/image"

// Lay out the mark and lettering from the original square artwork side by side.
export default function Brand() {
  return (
    <span role="img" aria-label="Novesix" className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-[#090a10] px-3 py-2 align-middle">
      <span className="relative block h-9 w-8 overflow-hidden">
        <Image src="/novesix.png" alt="" width={64} height={64} unoptimized
          className="absolute -top-[9px] -left-4 max-w-none" />
      </span>
      <span className="relative block h-5 w-24 overflow-hidden">
        <Image src="/novesix.png" alt="" width={136} height={136} unoptimized
          className="absolute -top-[95px] -left-5 max-w-none" />
      </span>
    </span>
  )
}
