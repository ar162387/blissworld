import { StoreLink as Link } from "@/components/StoreLink";

const questions = [
  {
    question: "How do I choose the right bag for work, school or everyday use?",
    answer: (
      <>
        Start with the <Link href="/catalogue">product listing</Link> and look
        for the dimensions and features you need. If you’re buying for a laptop,
        folder or lunch box, measure it first and{" "}
        <Link href="/contact">ask us to confirm the fit</Link> if the listing
        doesn’t give internal measurements.
      </>
    ),
  },
  {
    question: "How do I choose a colour or size?",
    answer: (
      <>
        Use the options on the product page to choose your colour or size where
        available. Check your selection in your bag before paying. Screen
        settings and lighting can affect how colours appear.
      </>
    ),
  },
  {
    question: "What if I’m between tracksuit sizes?",
    answer: (
      <>
        Check the sizes available for your chosen colour on the product page. If
        you’re between sizes,{" "}
        <Link href="/contact">ask us for measurements</Link> for that style
        before buying.
      </>
    ),
  },
  {
    question: "Where can I find the material and care instructions?",
    answer: (
      <>
        Check the product description and follow any care label that comes with
        your item. <Link href="/contact">Ask us</Link> about a specific product
        before cleaning it if you’re unsure which care method to use.
      </>
    ),
  },
  {
    question: "Can you deliver my order outside the UK?",
    answer: (
      <>
        Select your delivery country at checkout to see the available rate for
        your basket. UK orders qualify for free delivery from £100 after
        discounts. International rates apply at every order value. See our{" "}
        <Link href="/delivery">delivery information</Link> for details.
      </>
    ),
  },
  {
    question:
      "What if my item arrives damaged, faulty or different from what I ordered?",
    answer: (
      <>
        Send us your order reference and tell us which item is affected using
        the <Link href="/returns#return-request">return request form</Link>.
        We’ll explain the next steps and cover reasonable return costs where the
        goods are damaged on arrival, faulty, incorrect or not as described.
      </>
    ),
  },
  {
    question: "Can I return an item if I change my mind?",
    answer: (
      <>
        For most UK online orders, tell us within 14 days of delivery that you
        want to cancel. You then have 14 days to send the goods back. See our{" "}
        <Link href="/returns">returns and refunds policy</Link> for the full
        process.
      </>
    ),
  },
];

export function ProductFAQs() {
  return (
    <section
      id="faqs"
      className="product-faqs"
      aria-labelledby="product-faqs-title"
    >
      <header>
        <h2 id="product-faqs-title">Frequently asked questions</h2>
        <p>Help choosing a product, placing an order or starting a return.</p>
        <Link className="text-link" href="/contact">
          Contact us
        </Link>
      </header>
      <div>
        {questions.map(({ question, answer }) => (
          <details key={question}>
            <summary>{question}</summary>
            <p>{answer}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
