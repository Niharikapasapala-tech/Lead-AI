
import './ContactButtons.css'

function ContactButtons({ phone, email }) {
  return (
    <div className="contact-buttons">

      <a href={'tel:' + phone} className="call-btn">
        Call
      </a>

      <a href={'mailto:' + email} className="email-btn">
        Email
      </a>

      <a
        href={'https://wa.me/91' + phone}
        className="whatsapp-btn"
        target="_blank"
        rel="noreferrer"
      >
        WhatsApp
      </a>

    </div>
  )
}

export default ContactButtons
