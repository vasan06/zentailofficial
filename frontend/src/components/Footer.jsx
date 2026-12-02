export default function Footer() {
  return (
    <footer>
      {"\n    "}
      <div className="footer-content">
        {"\n      "}
        <div className="footer-left">
          {"\n        "}
          <div className="footer-logo">{"ZENTAIL"}</div>
          {"\n        "}
          <div className="quick-links">
            {"\n            "}
            <span className="quick-links-title">{"Quick Links"}</span>
            {"\n            "}
            <div className="quick-links-columns">
              {"\n                "}
              <div>
                {"\n                    "}
                <a href="/products">{"Products"}</a>
                {"\n                    "}
                <a href="/vet-locator">{"Vet Locator"}</a>
                {"\n                "}
              </div>
              {"\n                "}
              <div>
                {"\n                    "}
                <a href="/breeds">{"Breeds"}</a>
                {"\n                    "}
                <a href="/about">{"About Us"}</a>
                {"\n                "}
              </div>
              {"\n                "}
              <div>
                {"\n                    "}
                <a href="/book-slot">{"Book Slots"}</a>
                {"\n                "}
              </div>
              {"\n            "}
            </div>
            {"\n        "}
          </div>
          {"\n      "}
        </div>
        {"\n      "}
        <div className="footer-right">
          {"\n        "}
          <span className="contact-title">{"Contact us"}</span>
          {"\n        "}
          <p>
            {"Email: zentailofficials@gmail.com"}
            <br />
            {"\n           Phone: +91 830 00 22 991\n        "}
          </p>
          <br />
          {"\n        "}
          <div className="touch-in">
            {"\n          "}
            <span className="contact-title">{"Touch in"}</span>
            <br />
            {"\n          "}
            <div className="social-icons">
              {"\n            "}
              <a href="#">
                <img
                  height="35px"
                  width="35px"
                  src="/static/images/insta-removebg-preview.png"
                  alt="Instagram"
                />
              </a>
              {"\n            "}
              <a href="#">
                <img
                  height="35px"
                  width="35px"
                  src="/static/images/f1a68300-6835-463b-af59-8598914965ee-removebg-preview.png"
                  alt="Facebook"
                />
              </a>
              {"\n            "}
              <a href="#">
                <img
                  height="35px"
                  width="35px"
                  src="/static/images/wp-removebg-preview.png"
                  alt="WhatsApp"
                />
              </a>
              {"\n          "}
            </div>
            {"\n        "}
          </div>
          {"\n      "}
        </div>
        {"\n    "}
      </div>
      {"\n    "}
      <div className="footer-bottom">
        {"\n      "}
        <span>
          {"Copyrights 2025. All Rights reserved "}
          <br />
          <br />
          <a href="/privacy">{"Privacy"}</a>
          {" | "}
          <a href="/privacy">{"Terms"}</a>
        </span>
        {"\n    "}
      </div>
      {"\n  "}
    </footer>
  );
}
