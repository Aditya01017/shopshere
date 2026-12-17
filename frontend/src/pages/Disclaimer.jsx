import { Link } from 'react-router-dom';

const Disclaimer = () => (
  <article className="prose">
    <h1>Disclaimer</h1>
    <p className="prose-meta">Last updated 11 December 2026</p>

    <p className="callout">
      PEC Merch is a student portfolio project that shows how an online store for club merchandise works.
      It is not a real shop: nothing here is for sale, no money is charged and nothing is shipped.
    </p>

    <h2>Not affiliated with PEC or its clubs</h2>
    <p>
      The college, club and fest names are used only to make the demo realistic. PEC Merch is not run,
      endorsed or approved by Punjab Engineering College, Chandigarh, or by any club or fest named on this site.
      The product pictures and club colours are illustrations made for this project, not official logos or merchandise.
    </p>

    <h2>Payments are test payments</h2>
    <p>
      Checkout uses Razorpay in test mode. A test payment goes through the same steps as a real one, but no money moves.
      Never enter a real card number, UPI ID or bank details. Use the test details shown on the checkout page instead.
    </p>

    <h2>Products, prices and stock</h2>
    <p>
      Every product, price, size and stock level is sample data. Placing an order saves it in the project&apos;s
      database so the whole flow can be shown from cart to delivery status. It is not a promise to make or deliver anything.
    </p>

    <h2>Your data</h2>
    <ul>
      <li>An account stores your name, your email address and a hashed version of your password. The password itself is never stored.</li>
      <li>An order stores the delivery address you type at checkout.</li>
      <li>If the person running the demo has set up email, the store sends an order confirmation to the address you signed up with.</li>
      <li>A made-up name and address work just as well. There is no reason to give real personal details.</li>
    </ul>

    <h2>Services this site uses</h2>
    <p>
      Razorpay handles the payment window, Cloudinary stores product photos that admins upload, Gmail sends order
      emails and Google Fonts serves the typeface. Each service has its own terms and privacy policy.
    </p>

    <h2>Questions</h2>
    <p>
      For how returns would work, see the <Link to="/return">returns page</Link>. For questions about the project
      itself, read the <Link to="/about">About page</Link>.
    </p>
  </article>
);

export default Disclaimer;
