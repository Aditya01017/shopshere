const ReturnPolicy = () => (
  <article className="prose">
    <h1>Returns and exchanges</h1>
    <p className="prose-meta">Last updated 11 December 2026</p>

    <p className="callout">
      This is a demo store, so no returns or refunds are processed. The policy below describes how returns would
      work if the clubs sold through this site for real. The last section lists what the demo does today.
    </p>

    <h2>Wrong size</h2>
    <p>
      Exchange an item for another size within 7 days of delivery. It must be unworn and unwashed, with its tags on.
      The exchange depends on the new size being in stock. If it is not, you get a refund instead.
    </p>

    <h2>Damaged or wrong item</h2>
    <p>
      Report it within 48 hours of delivery with a photo of the item and the label. The club replaces it or refunds you in full.
      You do not pay anything to send it back.
    </p>

    <h2>Items that cannot be returned</h2>
    <ul>
      <li>Sticker packs and other One Size items once their packaging is opened.</li>
      <li>Items printed with a fest year, after that fest has ended.</li>
    </ul>

    <h2>Refunds</h2>
    <p>
      Refunds go back to the original payment method through Razorpay within 5 to 7 working days after the club receives the item.
    </p>

    <h2>What the demo does today</h2>
    <ul>
      <li>Orders move from Pending to Shipped to Delivered, one step at a time, when an admin updates them.</li>
      <li>There is no cancel, return or refund button yet. Those would be the next features to build.</li>
      <li>All payments are Razorpay test payments, so there is never any real money to refund.</li>
    </ul>
  </article>
);

export default ReturnPolicy;
