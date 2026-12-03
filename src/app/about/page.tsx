import Image from "next/image";
import Link from "next/link";
export const metadata = { title: "Our world" };
export default function About() {
  return (
    <main id="main">
      <section className="about-hero">
        <div>
          <p className="eyebrow">THIS IS MARVDELUXE</p>
          <h1>
            A world for
            <br />
            <em>your everyday.</em>
          </h1>
          <p>Quality. Style. Everyday living.</p>
          <p>
            From the bag you reach for to the colours that make them smile,
            MarvDeluxe brings bags, school essentials, tracksuits and everyday
            inspiration into one place.
          </p>
          <Link className="button dark" href="/catalogue">
            Explore our collection
          </Link>
        </div>
        <div className="about-brand">
          <Image
            src="/images/marvdeluxe-logo.png"
            width={650}
            height={650}
            alt="Official gold MarvDeluxe logo — Quality, Style, Everyday Living"
            priority
          />
        </div>
      </section>
      <section className="world-section">
        <p className="eyebrow">OUR POINT OF VIEW</p>
        <h2>
          Every day holds
          <br />a little <em>possibility.</em>
        </h2>
        <p>
          Expressive colours. Pieces that come together.
          <br />A collection to explore at your own pace.
        </p>
      </section>
      <section className="about-editorial">
        <Image
          src="/images/products/lavender-backpack-lavender.webp"
          alt="The Adventure School Bag in lavender"
          width={1536}
          height={1024}
        />
        <div>
          <p className="eyebrow">SCHOOL ESSENTIALS</p>
          <h2>
            Ready for
            <br />
            <em>the school day.</em>
          </h2>
          <p>
            Explore school bags in playful colours and choose the one that suits
            their day.
          </p>
          <Link className="text-link" href="/catalogue">
            Find your next favourite
          </Link>
        </div>
      </section>
    </main>
  );
}
