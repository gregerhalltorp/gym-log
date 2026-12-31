// What happens to someone's information when they have an account. A draft: it has to be read
// by someone who knows the law before anyone but invited people use it (docs/account.md).
// When what's said here changes, raise PRIVACY in packages/core/src/programs/api.ts, so
// everybody is asked again.

import './account.css';

export function PrivacyNotice() {
  return (
    <div class="privacy" id="privacy">
      <p>
        With an account, your log is stored on the app’s server too. Nothing is stored there before
        you’ve said yes.
      </p>
      <h3>What’s stored</h3>
      <ul>
        <li>Your sessions: dates, exercises, weights, reps and notes.</li>
        <li>Your programs, and exercises you’ve added or changed, with their notes.</li>
        <li>Your limits, and the exercises you’ve marked as hurting or working.</li>
      </ul>
      <p>
        <b>Notes, limits and marks can say something about your health.</b> Everything is stored
        until you delete it. What you delete can be left in the server’s own backups for a week. If
        the same session was changed on two phones, the version that isn’t used is kept for 30 days.
      </p>
      <h3>What Claude, an AI, gets</h3>
      <p>Only when you ask for a program, or for a change to one:</p>
      <ul>
        <li>What you ask for: days, minutes, goal, equipment and what you write yourself.</li>
        <li>Your limits, with their notes, and what you’ve marked as hurting or working.</li>
        <li>Exercises you’ve added or changed, without their notes.</li>
        <li>When you change a program: the programs you use now.</li>
      </ul>
      <p>Never your sessions, weights or notes on exercises, and not your name or email address.</p>
      <h3>Who handles it</h3>
      <ul>
        <li>
          <b>The app’s server,</b> at Google in Stockholm. It stores your log, how much you’ve used
          Claude, and Claude’s answers for a week. It doesn’t store what you asked.
        </li>
        <li>
          <b>Anthropic,</b> who make Claude. This can be outside the EU. They delete it within 30
          days, except in special cases such as misuse, and don’t train their models on it.
        </li>
        <li>
          <b>Google</b> handles the login, and knows your email address and when you log in.
        </li>
      </ul>
      <h3>Your choices</h3>
      <ul>
        <li>Export backup gives you a file with everything.</li>
        <li>Delete my account removes everything that’s stored, and your login.</li>
      </ul>
    </div>
  );
}
