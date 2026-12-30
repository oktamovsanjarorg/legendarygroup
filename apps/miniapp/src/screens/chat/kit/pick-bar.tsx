import { Icon } from './icon.js';

/** Belgilash paneli: ro'yxat boshida, sarlavha va qidiruv o'rnida. */
export function PickBar(props: {
  title: string;
  closeLabel: string;
  allLabel: string;
  sendLabel: string;
  disabled: boolean;
  onClose: () => void;
  onAll: () => void;
  onSend: () => void;
}) {
  return (
    <div className="u-pickbar" role="toolbar" aria-label={props.title}>
      <button type="button" aria-label={props.closeLabel} onClick={props.onClose}>
        <Icon name="x" />
      </button>
      <b aria-live="polite">{props.title}</b>
      <button type="button" onClick={props.onAll}>
        {props.allLabel}
      </button>
      <button
        type="button"
        className="u-pickbar-go"
        disabled={props.disabled}
        onClick={props.onSend}
      >
        {props.sendLabel}
      </button>
    </div>
  );
}
