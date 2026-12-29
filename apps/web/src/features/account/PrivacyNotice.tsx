// What happens to someone's information when they ask for programs. A draft: it has to be
// read by someone who knows the law before anyone but invited people use it (docs/cloud.md).
// When what's said here changes, raise PRIVACY in features/generate/api.ts, so everybody is
// asked again.

export function PrivacyNotice() {
  return (
    <div class="privacy" id="privacy">
      <p>
        Your log stays on this device. Something is sent only when you ask for a new program or a
        change to one, and only after you’ve said yes to it.
      </p>
      <h3>What’s sent then</h3>
      <ul>
        <li>What you ask for: days, minutes, goal, equipment and what you write yourself.</li>
        <li>
          Your limits, with their notes, and the exercises you’ve marked as hurting or working.{' '}
          <b>This can say something about your health.</b>
        </li>
        <li>Exercises you’ve added or changed, without their notes.</li>
        <li>When you change a program: the programs you use now.</li>
      </ul>
      <p>
        Not sent: your sessions, weights and notes on exercises. Claude isn’t told your name or
        email address.
      </p>
      <h3>Who gets it</h3>
      <ul>
        <li>
          <b>The app’s server,</b> at Google in Stockholm. It keeps the answer for a week, in case
          your phone loses the connection, and how much you’ve used the service. It doesn’t keep
          what you asked.
        </li>
        <li>
          <b>Anthropic,</b> whose AI, Claude, makes the program. This can be outside the EU. They
          delete it within 30 days, except in special cases such as misuse, and don’t train their
          models on it.
        </li>
        <li>
          <b>Google</b> handles the login, and knows your email address and when you log in.
        </li>
      </ul>
      <p>Don’t write anything you wouldn’t want them to see.</p>
    </div>
  );
}
