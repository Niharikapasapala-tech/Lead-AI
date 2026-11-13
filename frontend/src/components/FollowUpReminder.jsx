
import { useState } from 'react';
import './FollowUpReminder.css';

function FollowUpReminder({ leadName, dueDate }) {
  const [done, setDone] = useState(false);

  return (
    <div className="follow-up-reminder">
      <div
        className={`follow-up-reminder-content ${
          done ? 'follow-up-reminder-completed' : ''
        }`}
      >
        <h3>Follow up with {leadName}</h3>
        <p>Due: {dueDate}</p>
      </div>

      <label className="follow-up-reminder-checkbox">
        <input
          type="checkbox"
          checked={done}
          onChange={(event) => setDone(event.target.checked)}
        />
        Done
      </label>
    </div>
  );
}

export default FollowUpReminder;
