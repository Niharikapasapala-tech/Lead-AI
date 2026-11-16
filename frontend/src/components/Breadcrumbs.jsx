import './Breadcrumbs.css'

function Breadcrumbs({ items }) {
  return (
    <div className="breadcrumbs-container">
      {items.map((item, i) => (
        <span key={item} className="breadcrumbs-item">
          {i > 0 && (
            <span className="breadcrumbs-separator">/</span>
          )}

          <span
            className={
              i === items.length - 1
                ? 'breadcrumbs-current'
                : 'breadcrumbs-link'
            }
          >
            {item}
          </span>
        </span>
      ))}
    </div>
  )
}

export default Breadcrumbs