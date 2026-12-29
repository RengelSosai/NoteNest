import React, { useEffect, useRef, useState } from "react";
import { logo } from "./Common";

const titles = {
  "#policy": "Copyright and Academic Integrity Policy",
  "#about": "About NoteNest",
};

function Policy() {
  return (
    <>
      <h2>Share materials you have permission to share</h2>
      <p>
        Upload your own notes only when your course allows sharing. Credit your
        sources. Leave out textbook scans, lecture slides, diagrams and other
        people’s work unless the rights holder has given permission for that
        use. Credit alone does not give permission. Sell notes only if your
        course allows sales and you have the right to sell all included
        material.
      </p>
      <h2>Check past papers and ICA papers</h2>
      <p>
        Only officially released papers are eligible. Attach a PDF of the rights
        holder’s written permission to distribute the paper on NoteNest, even
        for free listings. An Admin must check the permission before
        publication.
      </p>
      <p className="infoHighlight">
        <strong>Charging for a paper?</strong> The permission must explicitly
        allow paid resale. You must confirm this separately. Permission to share
        a paper for free is insufficient.
      </p>
      <h2>Keep assessments fair</h2>
      <p>
        Never post or request leaked papers, live exam content, answers to
        ongoing assessments or work to submit as your own. Use resources for
        revision, follow your course rules and cite the work you use. Keep
        downloaded files for personal study.
      </p>
      <h2>Report a problem</h2>
      <p>
        Choose <strong>Report</strong> on a resource or request and describe the
        issue, such as an incorrect module, a copyright concern or a live exam.
        An admin reviews guest reports before taking action. Reports from
        signed-in members hide the item until review. If your submission is
        rejected, read the reason and correct the issue before resubmitting.
      </p>
    </>
  );
}

function About() {
  return (
    <>
      <h2>Made for the University of Vavuniya</h2>
      <p>
        NoteNest is a student project for the faculties of Technological
        Studies, Applied Science and Business Studies. It brings course notes,
        released papers and second-hand books together by module.
      </p>
      <h2>Find a resource or ask for one</h2>
      <p>
        Search by module code, such as <strong>TICT2233</strong>, to see
        relevant materials. If something is missing, post a request with the
        module, resource type and topic. Sellers can respond by uploading a
        resource for that request.
      </p>
      <h2>One account for buying and selling</h2>
      <p>
        Choose Buyer, Seller or both with one email. Add a second role later in
        Profile. To publish, check your full name in Profile, then submit a
        registration number and a fictional student ID from Seller verification.
        A local check flags possible ID mismatches for review. An Admin compares
        the name and number with the ID, then approves or gives a reason for
        rejection. The ID file is deleted after the decision.
      </p>
      <p>
        Past papers and ICA papers go through a separate permission review, even
        for verified sellers.
      </p>
      <h2>Simulated checkout</h2>
      <p>
        New buyers start at LKR 0. Use <strong>Add demo funds</strong> in
        Transactions or at checkout to choose an amount. A confirmed purchase
        moves that price from the buyer’s demo balance to the seller’s. Sellers
        can check their earnings in Sales. Demo funds have no cash value.
      </p>
      <p className="infoHighlight">
        For a free PDF, choose <strong>Download PDF</strong> directly. For a
        signed-in buyer, the download also appears in My Library. For a paid
        resource, choose <strong>Buy</strong> and select a simulated card,
        mobile wallet or bank transfer. Check the total in Sri Lankan rupees
        (LKR) and select <strong>Confirm simulated purchase</strong>. Your
        receipt appears in Transactions and your purchase is added to Library.
        Cancelling creates no order. No real money changes hands, and no banking
        details are collected.
      </p>
    </>
  );
}

// Keep the app mounted so a policy visit preserves the upload and its files.
export default function Site({ children }) {
  const [page, setPage] = useState(titles[location.hash] ? location.hash : "");
  const previous = useRef({ hash: "", y: 0 });
  const heading = useRef(null);
  useEffect(() => {
    function navigate(event) {
      const from = new URL(event.oldURL).hash;
      if (titles[location.hash] && !titles[from])
        previous.current = { hash: from, y: window.scrollY };
      setPage(titles[location.hash] ? location.hash : "");
    }
    window.addEventListener("hashchange", navigate);
    return () => window.removeEventListener("hashchange", navigate);
  }, []);
  useEffect(() => {
    if (!page) return;
    const oldTitle = document.title;
    document.title = titles[page] + " · NoteNest";
    heading.current.focus({ preventScroll: true });
    window.scrollTo(0, 0);
    return () => {
      document.title = oldTitle;
    };
  }, [page]);
  function back() {
    history.replaceState(
      null,
      "",
      location.pathname + location.search + previous.current.hash,
    );
    setPage("");
    requestAnimationFrame(() => window.scrollTo(0, previous.current.y));
  }
  return (
    <div className="siteFrame">
      <div hidden={!!page}>{children}</div>
      {page && (
        <main className="information">
          <div className="infoTop">
            {logo}
            <button onClick={back}>← Back to NoteNest</button>
          </div>
          <div className="infoBanner">
            <div>
              <span>University of Vavuniya</span>
              <h1 ref={heading} tabIndex={-1}>
                {titles[page]}
              </h1>
            </div>
            <img src="/books.svg" alt="" />
          </div>
          <div className="infoContent">
            {page === "#policy" ? <Policy /> : <About />}
          </div>
        </main>
      )}
      <footer className="siteFooter">
        <span>NoteNest · University of Vavuniya</span>
        {Object.entries(titles)
          .reverse()
          .map(([id, title]) => (
            <a
              key={id}
              href={id}
              aria-current={page === id ? "page" : undefined}
            >
              {title}
            </a>
          ))}
      </footer>
    </div>
  );
}
