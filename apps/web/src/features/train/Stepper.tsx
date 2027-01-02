// A number with minus and plus beside it. The number itself is a field, for typing when it's
// far to go. What it starts from shows as a placeholder; a pale 0 when that isn't known.

export interface StepperProps {
  id: string;
  /** "weight", "reps": for screen readers. */
  what: string;
  unit: string;
  value: string;
  from: string;
  onInput: (text: string) => void;
  /** One step up or down. */
  onStep: (direction: 1 | -1) => void;
}

export function Stepper(props: StepperProps) {
  return (
    <div class="stepper">
      <button data-step="-" aria-label={`Less ${props.what}`} onClick={() => props.onStep(-1)}>
        −
      </button>
      <label>
        <input
          inputmode="decimal"
          id={props.id}
          aria-label={props.what}
          class={props.from ? '' : 'unknown'}
          placeholder={props.from || '0'}
          value={props.value}
          onFocus={(e) => e.currentTarget.select()}
          onInput={(e) => props.onInput(e.currentTarget.value)}
        />
        <i>{props.unit}</i>
      </label>
      <button data-step="+" aria-label={`More ${props.what}`} onClick={() => props.onStep(1)}>
        +
      </button>
    </div>
  );
}
