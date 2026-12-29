// While Claude works. Nobody knows how far it has come, so the bar only shows the usual time.

export function Waiting(props: {
  title: string;
  about: string;
  usually: string;
  quick?: boolean;
  onCancel: () => void;
}) {
  return (
    <div class={['waiting', { quick: !!props.quick }]} id="swaiting" role="status">
      <h2>{props.title}</h2>
      <div class="bar">
        <i />
      </div>
      <p>{props.about}</p>
      <p class="mute">
        Usually takes about {props.usually}. You can leave this screen or lock the phone: it’s here
        when you come back.
      </p>
      <button class="btn" id="scancel" onClick={() => props.onCancel()}>
        Cancel
      </button>
    </div>
  );
}
