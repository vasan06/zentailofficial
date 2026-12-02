export default function Privacy() {
  return (
    <>
      {"\n\n"}
      <div className="legal-container">
        {"\n    \n    "}
        <section id="privacy">
          {"\n        "}
          <h1>{"Privacy & Data Protection Policy"}</h1>
          {"\n        "}
          <p>
            <strong>{"Effective Date:"}</strong>
            {" January 4, 2026"}
          </p>
          {"\n\n        "}
          <h2>{"1. Comprehensive Data Collection"}</h2>
          {"\n        "}
          <p>
            {
              "At ZenTail, we recognize that your privacy and the privacy of your pets are of paramount importance. We collect data to provide a seamless veterinary connection service. This data collection is categorized as follows:"
            }
          </p>
          {"\n        \n        "}
          <h3>{"1.1 User Personal Information"}</h3>
          {"\n        "}
          <p>
            {
              "We collect identifiable information including your full name, primary email address, and the phone number you provide when booking. This data is essential for maintaining your user profile and allowing clinics to contact you regarding your pet's health status."
            }
          </p>
          {"\n\n        "}
          <h3>{"1.2 Pet Biological and Health Data"}</h3>
          {"\n        "}
          <p>
            {
              "To assist veterinarians in preparing for your visit, we store profiles for your animals, including pet name, type, optional breed, and the reason for the visit. Booking information is available to authorized administrators to manage appointment requests."
            }
          </p>
          {"\n\n        \n\n        "}
          <h2>{"2. Geolocation and Map Services"}</h2>
          {"\n        "}
          <p>
            {
              'Our "Vet Locator" tool utilizes the Leaflet.js and OpenStreetMap APIs. When you select "Use My Location," your coordinates are used in the browser to show your position on the map. When you request directions, the routing provider receives your starting and destination coordinates. ZenTail does not log precise location coordinates on its server.'
            }
          </p>
          {"\n\n        "}
          <div className="highlight-box">
            {"\n            "}
            <strong>{"Data Security:"}</strong>
            {
              " ZenTail hashes passwords and restricts access to booking data. Encryption provided by hosting and database infrastructure depends on the deployment configuration.\n        "
            }
          </div>
          {"\n\n        "}
          <h2>{"3. Third-Party Disclosures"}</h2>
          {"\n        "}
          <p>
            {
              "We do not sell, trade, or rent your personal information to marketing firms. Booking data is accessible to authorized administrators. Map and routing providers receive the requests needed to display maps and provide directions. We may disclose data if required by law to prevent animal cruelty or to comply with a judicial proceeding."
            }
          </p>
          {"\n    "}
        </section>
        {"\n\n    "}
        <div className="page-break">
          <span className="page-label">{"Page 2: Terms of Service"}</span>
        </div>
        {"\n\n    "}
        <section id="terms">
          {"\n        "}
          <h1>{"Terms of Service Agreement"}</h1>
          {"\n        \n        "}
          <h2>{"1. User Obligations and Account Security"}</h2>
          {"\n        "}
          <p>
            {
              "By accessing ZenTail, you agree to provide true, accurate, and current information. You are responsible for all activities that occur under your session. ZenTail is intended for use by individuals aged 18 and older."
            }
          </p>
          {"\n\n        \n\n        "}
          <h2>{"2. Professional Relationship Disclaimer"}</h2>
          {"\n        "}
          <h3>{"2.1 Not a Medical Provider"}</h3>
          {"\n        "}
          <p>
            {
              "ZenTail is a technology platform, NOT a veterinary clinic. The information provided on this website, including articles and locator data, does not constitute professional medical advice. Always seek the advice of your veterinarian with any questions you may have regarding a pet's medical condition."
            }
          </p>
          {"\n\n        "}
          <h3>{"2.2 Emergency Use"}</h3>
          {"\n        "}
          <p>
            {
              "This platform is for scheduled appointments only. If your pet is experiencing a life-threatening emergency (seizures, severe bleeding, or poisoning), do not use the booking form. Contact an emergency animal hospital immediately."
            }
          </p>
          {"\n\n        "}
          <h2>{"3. Intellectual Property Rights"}</h2>
          {"\n        "}
          <p>
            {
              'All content, including the ZenTail logo, custom "Paw-Loader" animations, UI designs, and the database architecture, is the exclusive property of ZenTail. Unauthorized reproduction, scraping, or "framing" of our data is strictly prohibited and subject to legal action under digital copyright laws.'
            }
          </p>
          {"\n\n        "}
          <h2>{"4. Acceptable Conduct"}</h2>
          {"\n        "}
          <ul>
            {"\n            "}
            <li>
              <strong>{"No Ghost-Booking:"}</strong>
              {
                " Repeatedly booking slots and failing to show up may result in account suspension."
              }
            </li>
            {"\n            "}
            <li>
              <strong>{"No Data Scraping:"}</strong>
              {
                " You may not use automated systems to extract clinic lists or contact information from our locator."
              }
            </li>
            {"\n            "}
            <li>
              <strong>{"Respectful Interaction:"}</strong>
              {
                " Any harassment of clinic staff or ZenTail admins will result in a permanent ban."
              }
            </li>
            {"\n        "}
          </ul>
          {"\n    "}
        </section>
        {"\n\n    "}
        <div className="page-break">
          <span className="page-label">{"Page 3: Booking & Liability"}</span>
        </div>
        {"\n\n    "}
        <section id="liability">
          {"\n        "}
          <h1>{"Appointment & Liability Policy"}</h1>
          {"\n\n        "}
          <h2>{"1. The Booking Process"}</h2>
          {"\n        "}
          <p>
            {
              'ZenTail facilitates the communication between the pet owner and the clinic. A booking submitted via our "Book a Slot" form is considered a '
            }
            <strong>{'"Request"'}</strong>
            {
              " and does not guarantee a reserved time until the status on your dashboard changes to "
            }
            <strong>{'"Approved"'}</strong>
            {"."}
          </p>
          {"\n\n        \n\n        "}
          <h3>{"1.1 Status Definitions"}</h3>
          {"\n        "}
          <ul>
            {"\n            "}
            <li>
              <strong>{"Pending:"}</strong>
              {" Your request is waiting for clinic review."}
            </li>
            {"\n            "}
            <li>
              <strong>{"Confirmed/Approved:"}</strong>
              {" The clinic has officially blocked the time for you."}
            </li>
            {"\n            "}
            <li>
              <strong>{"Cancelled:"}</strong>
              {
                ' The clinic is unable to fulfill the request. A reason (e.g., "Doctor Unavailable") will be provided in the tracking dashboard.'
              }
            </li>
            {"\n        "}
          </ul>
          {"\n\n        "}
          <h2>{"2. Limitation of Liability"}</h2>
          {"\n        "}
          <p>
            {
              "ZenTail and its developers are not liable for any damages, health complications, or financial losses arising from:"
            }
          </p>
          {"\n        "}
          <ul>
            {"\n            "}
            <li>
              {
                "Clinical errors or medical malpractice performed at a third-party clinic found via our locator."
              }
            </li>
            {"\n            "}
            <li>
              {
                "Inaccuracies in clinic operating hours or contact information provided by map APIs."
              }
            </li>
            {"\n            "}
            <li>
              {
                'Technical failures preventing the delivery of "Real-time" status updates.'
              }
            </li>
            {"\n        "}
          </ul>
          {"\n\n        "}
          <h2>{"3. Indemnification"}</h2>
          {"\n        "}
          <p>
            {
              "You agree to indemnify and hold harmless ZenTail, its officers, and developers from any claims or demands made by any third party due to or arising out of your breach of these Terms, or your violation of any law or the rights of a third party."
            }
          </p>
          {"\n\n        "}
          <div className="footer-note">
            {"\n            \u00a9 2026 ZenTail. All Rights Reserved. "}
            <br />
            {" Contact: zentailofficial@gmail.com\n        "}
          </div>
          {"\n    "}
        </section>
        {"\n\n"}
      </div>
      {"\n\n"}
    </>
  );
}
