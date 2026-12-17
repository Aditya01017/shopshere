import { Link } from 'react-router-dom';

const About = () => (
  <article className="prose">
    <h1>About this project</h1>
    <p className="prose-meta">A portfolio project by Aditya Jain</p>

    <p>
      Every club and fest at PEC sells its own hoodies and tees, often through forms and group chats.
      PEC Merch puts all of that in one shop: pick a club, choose a size, pay, and follow the order until it is delivered.
    </p>
    <p>
      It is a working full-stack app, not a mock-up. Stock is tracked per size, the server works out the price itself,
      and a payment is checked with Razorpay before an order is saved. See the <Link to="/disclaimer">disclaimer</Link> for what is and is not real.
    </p>

    <h2>How it is built</h2>
    <ul>
      <li>React 18 with Vite for the storefront and the admin screens, and Redux Toolkit for the cart.</li>
      <li>An Express 5 API with JWT logins, rate limits and security headers.</li>
      <li>PostgreSQL for users, clubs, products, stock per size and orders. An order and its stock change are saved in one transaction.</li>
      <li>Razorpay in test mode for payments, Cloudinary for product photos and Nodemailer for order emails.</li>
      <li>The sample product pictures are SVG illustrations drawn by a script in the project.</li>
    </ul>

    <h2>Source code</h2>
    <p>
      The code is on GitHub at <a href="https://github.com/Aditya01017" target="_blank" rel="noreferrer">github.com/Aditya01017</a>.
    </p>
  </article>
);

export default About;
