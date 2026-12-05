import logo from "@/assets/vw-logo.png";

export function BrandLogo({ className }: { className?: string }) {
  return <img src={logo} alt="VW Markets" width={938} height={487} className={`object-contain ${className ?? ""}`} />;
}