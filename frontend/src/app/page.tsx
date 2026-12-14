import Link from "next/link";

export default function Home() {
  return (
    <section className="home-hero page-container">
      <div className="hero-copy">
        <p className="eyebrow">
          <span className="eyebrow-dot" />
          YOUR KITCHEN, WELL KEPT
        </p>
        <h1>
          Keep the recipes
          <br />
          <span>worth coming back to.</span>
        </h1>
        <p className="hero-description">
          A thoughtful home for family favorites, weeknight discoveries, and
          everything you want to make again.
        </p>
        <div className="hero-actions">
          <Link className="button button-primary button-large" href="/signup">
            Start your recipe book
            <span aria-hidden="true">→</span>
          </Link>
          <Link className="hero-login-link" href="/login">
            I already have an account
          </Link>
        </div>
      </div>
      <div className="hero-art" aria-hidden="true">
        <div className="hero-art-ring hero-art-ring-outer" />
        <div className="hero-art-ring hero-art-ring-inner" />
        <div className="recipe-card-illustration">
          <span className="recipe-card-label">FROM THE FAMILY TABLE</span>
          <span className="recipe-card-title">Sunday tomato</span>
          <span className="recipe-card-title recipe-card-title-indent">
            sauce
          </span>
          <span className="recipe-card-rule" />
          <span className="recipe-card-detail">A little patience. A lot of love.</span>
          <span className="recipe-card-tomato" aria-hidden="true">
            ✳
          </span>
        </div>
        <span className="hero-spark hero-spark-one">✳</span>
        <span className="hero-spark hero-spark-two">✳</span>
      </div>
      <div className="hero-note">
        <span className="hero-note-icon" aria-hidden="true">
          ♡
        </span>
        <span>Made to be passed around.</span>
      </div>
    </section>
  );
}
