type ParodyNoticeProps = {
  compact?: boolean;
};

export function ParodyNotice({ compact = false }: ParodyNoticeProps) {
  return (
    <aside aria-label="Paroodia märkus" className={compact ? "parody-notice parody-notice--compact" : "parody-notice"}>
      RISKander on satiiriline väljamõeldud projekt ega ole Recander OÜ ametlik mäng ega veebileht.
    </aside>
  );
}
