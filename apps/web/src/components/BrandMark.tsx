/** شعار AK Tech — النسخة الفاتحة للأسطح الداكنة */
export function BrandMark({ light = false, className = 'brand-mark' }: { light?: boolean; className?: string }) {
  return <img className={className} src={light ? '/brand-mark-light.png' : '/brand-mark.png'} alt="" aria-hidden />;
}
