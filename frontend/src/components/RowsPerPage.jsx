
import { useState } from 'react'
import './RowsPerPage.css'

function RowsPerPage() {
  const [rows, setRows] = useState(10)

  return (
    <div className="rows-per-page">
      <div className="rows-per-page-buttons">
        {[10, 25, 50].map((number) => (
          <button
            key={number}
            type="button"
            className={rows === number ? 'active' : ''}
            onClick={() => setRows(number)}
          >
            {number}
          </button>
        ))}
      </div>

      <p className="rows-per-page-text">
        Showing {rows} leads per page
      </p>
    </div>
  )
}

export default RowsPerPage
