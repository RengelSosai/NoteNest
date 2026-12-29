import React, { useState } from "react";
import methods from "../../../shared/paymentMethods.json";

const money = (amount) => "LKR " + Number(amount).toLocaleString("en-US");
const date = (time, clock = false) =>
  new Date(Number(time)).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    ...(clock ? { hour: "2-digit", minute: "2-digit" } : {}),
  });
const reference = (order) =>
  "NN-" + order.id.replaceAll("-", "").slice(0, 12).toUpperCase();
const methodName = (order) =>
  order.amount
    ? methods[order.paymentMethod] || "Method not recorded"
    : "Free resource";
const icons = {
  card: "M3 5h18v14H3z M3 9h18 M7 15h4",
  wallet:
    "M4 7V5l13-3v5M5 7h15v13H5a2 2 0 0 1-2-2V7m17 4h-6a2.5 2.5 0 0 0 0 5h6 M15 13.5h.5",
  bank: "M2 9l10-6 10 6H2z M5 12v6m5-6v6m4-6v6m5-6v6 M2 21h20",
  paper: "M5 3h10l4 4v14H5z M14 3v6h5M8 13h8m-8 4h6",
  check: "m5 12 5 5L20 7",
  search: "M16 16l5 5M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0",
  print: "M6 9V3h12v6M6 17H3V9h18v8h-3 M6 14h12v7H6z M17 11.5h1",
};
function Icon({ name }) {
  return (
    <svg
      aria-hidden="true"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={icons[name]} />
    </svg>
  );
}
const descriptions = {
  card: "Simulate a card payment without entering a card number.",
  wallet: "Simulate approval from a mobile wallet.",
  bank: "Simulate a transfer without signing in to a bank.",
};
function DemoFunds({ addFunds, needed = 0 }) {
  const [amount, amountChanged] = useState(needed || "");
  const [pending, setPending] = useState(false);
  const [reference, newReference] = useState(() => crypto.randomUUID());
  const canAdd =
    Number.isInteger(Number(amount)) && amount > 0 && amount <= 1000000;
  return (
    <details className="demoTopup" open={needed > 0 || undefined}>
      <summary>Add demo funds</summary>
      <p>
        This only changes your NoteNest test balance. You will never be charged.
      </p>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (!canAdd || pending) return;
          const panel = e.currentTarget.closest("details");
          setPending(true);
          try {
            if (await addFunds(Number(amount), reference)) {
              newReference(crypto.randomUUID());
              amountChanged("");
              panel.open = false;
            }
          } finally {
            setPending(false);
          }
        }}
      >
        <label>
          Amount in LKR
          <input
            type="number"
            min="1"
            max="1000000"
            step="1"
            required
            placeholder="Enter amount"
            value={amount}
            onChange={(e) => amountChanged(e.target.value)}
          />
        </label>
        <button type="submit" disabled={pending || !canAdd}>
          {pending ? "Adding…" : "Confirm demo top-up"}
        </button>
      </form>
    </details>
  );
}

export function CheckoutPage({
  listing,
  subject,
  onConfirm,
  onCancel,
  wallet,
  addFunds,
}) {
  const [method, choose] = useState("");
  const [busy, mark] = useState(false);
  const total = money(listing.price),
    remaining = wallet.available - listing.price;
  const enough = remaining >= 0;
  return (
    <div className="paymentPage">
      <div className="paymentIntro">
        <span>Simulation</span> No real money will be charged. You won’t need
        any bank or card details.
      </div>
      {!enough && (
        <div className="needFunds" role="status">
          <b>Insufficient demo funds</b>
          <p>
            Your balance is {money(wallet.available)}. Add at least{" "}
            {money(-remaining)} to pay for this resource.
          </p>
          <DemoFunds key={remaining} addFunds={addFunds} needed={-remaining} />
        </div>
      )}
      <form
        className="paymentGrid"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!method || busy || !enough) return;
          mark(true);
          try {
            await onConfirm(method);
          } finally {
            mark(false);
          }
        }}
      >
        <fieldset className="methodList" disabled={busy}>
          <legend>Choose a payment method</legend>
          {Object.entries(methods).map(([key, label]) => (
            <label
              key={key}
              className={
                method === key ? "payOption selectedPayment" : "payOption"
              }
            >
              <span className="payIcon">
                <Icon name={key} />
              </span>
              <span>
                <b>{label}</b>
                <span>{descriptions[key]}</span>
              </span>
              <input
                type="radio"
                name="method"
                value={key}
                required
                checked={method === key}
                onChange={() => choose(key)}
              />
            </label>
          ))}
          <p className="payHelp">
            {listing.pickup
              ? "After confirmation, find your campus pickup details in Library."
              : "After confirmation, you can download the complete PDF from your receipt or Library."}
          </p>
        </fieldset>
        <section className="paySummary">
          <h2>Order summary</h2>
          <div className="payItem">
            <span className="payIcon">
              <Icon name="paper" />
            </span>
            <div>
              <small>
                {subject.code} · {listing.kind}
              </small>
              <h3>{listing.title}</h3>
              <p>Sold by {listing.name}</p>
            </div>
          </div>
          <dl className="payFacts">
            <div>
              <dt>Delivery</dt>
              <dd>{listing.pickup ? "Campus pickup" : "PDF download"}</dd>
            </div>
            <div>
              <dt>Method</dt>
              <dd>{methods[method] || "Select a method"}</dd>
            </div>
            <div className="payTotal">
              <dt>Total</dt>
              <dd>{total}</dd>
            </div>
          </dl>
          <div className="transferPreview" aria-live="polite">
            <div>
              <span>Buyer demo balance</span>
              <strong>{money(wallet.available)}</strong>
            </div>
            <div>
              <span>Transfer to {listing.name}</span>
              <strong>− {total}</strong>
            </div>
            <div>
              <b>{enough ? "Balance after payment" : "Shortfall"}</b>
              <strong>{money(Math.abs(remaining))}</strong>
            </div>
          </div>
          <button className="primary" disabled={busy || !method || !enough}>
            {busy ? "Recording purchase…" : "Confirm simulated purchase"}
          </button>
          <button
            className="cancelPay"
            type="button"
            disabled={busy}
            onClick={onCancel}
          >
            Cancel
          </button>
        </section>
      </form>
    </div>
  );
}

export function Transactions({
  orders,
  role,
  openReceipt,
  explore,
  wallet,
  addFunds,
  reload,
}) {
  const [search, query] = useState("");
  const [filter, select] = useState("");
  const buyer = role === "Buyer",
    seller = role === "Seller";
  const rows = orders.filter((x) => !buyer || x.amount > 0);
  const shown = rows.filter(
    (o) =>
      (!filter ||
        (filter === "free"
          ? !o.amount
          : filter === "other"
            ? o.amount && !o.paymentMethod
            : o.paymentMethod === filter)) &&
      [
        o.title,
        o.moduleCode,
        o.buyerName,
        o.sellerName,
        o.id,
        reference(o),
        methodName(o),
      ]
        .join(" ")
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
  );
  const total = shown.reduce((sum, o) => sum + o.amount, 0);
  return (
    <div className="transactionPage">
      {wallet && (
        <div className="demoAccount">
          <div className="demoHeadline">
            <span className="payIcon">
              <Icon name="wallet" />
            </span>
            <div>
              <b>{buyer ? "Buyer demo balance" : "Seller demo balance"}</b>
              <strong>{money(wallet.available)}</strong>
            </div>
            <button type="button" onClick={reload}>
              Refresh balance
            </button>
          </div>
          {buyer ? (
            <>
              <p>
                {wallet.opening === 0 && wallet.added === 0 ? (
                  "Add demo funds when you want to buy a paid resource. Free PDFs need no funds."
                ) : (
                  <>
                    Added {money(wallet.added)} · Spent {money(wallet.spent)}
                  </>
                )}
              </p>
              <DemoFunds addFunds={addFunds} />
            </>
          ) : (
            <p>
              New demo payments go here in full. These funds have no cash value.
            </p>
          )}
        </div>
      )}
      <div className="historyBanner">
        <div>
          <h2>
            {buyer
              ? "Purchase history"
              : seller
                ? "Sales history"
                : "Transaction history"}
          </h2>
          <p>
            {buyer
              ? "Paid orders and receipts appear here. Free resources stay in Library."
              : "Review completed demo orders and free library additions."}
          </p>
        </div>
        <div>
          <span>
            {seller
              ? "Simulated sales"
              : buyer
                ? "Simulated spending"
                : "Simulated total"}
          </span>
          <strong>{money(total)}</strong>
        </div>
      </div>
      {!rows.length ? (
        <div className="emptyHistory">
          <h3>{buyer ? "No paid purchases yet" : "No transactions yet"}</h3>
          {buyer && (
            <>
              <p>
                Choose a resource and complete checkout to see your first
                receipt.
              </p>
              <button onClick={explore}>Explore resources</button>
            </>
          )}
        </div>
      ) : (
        <>
          <div className="historyTools">
            <label>
              <Icon name="search" />
              <input
                aria-label="Search transactions"
                type="search"
                placeholder="Search by resource, module or ID"
                value={search}
                onChange={(e) => query(e.target.value)}
              />
            </label>
            <select
              aria-label="Filter by payment method"
              value={filter}
              onChange={(e) => select(e.target.value)}
            >
              <option value="">All methods</option>
              {Object.entries(methods).map(([key, name]) => (
                <option key={key} value={key}>
                  {name}
                </option>
              ))}
              {rows.some((o) => o.amount && !o.paymentMethod) && (
                <option value="other">Method not recorded</option>
              )}
              {!buyer && <option value="free">Free resources</option>}
            </select>
          </div>
          <div className="historyRows">
            {!shown.length && (
              <p className="emptyHistory">
                No results.{" "}
                <button
                  onClick={() => {
                    query("");
                    select("");
                  }}
                >
                  Clear filters
                </button>
              </p>
            )}
            {shown.map((o) => (
              <article key={o.id} className="transactionRow">
                <div className="transactionName">
                  <small>
                    {o.moduleCode && o.moduleCode + " · "}
                    {date(o.createdAt)}
                  </small>
                  <h3>{o.title}</h3>
                  <span>{reference(o)}</span>
                </div>
                <div className="transactionMethod">
                  <b>{methodName(o)}</b>
                  <span>
                    {o.transferAt
                      ? buyer
                        ? "Sent to " + o.sellerName
                        : seller
                          ? "Received from " + o.buyerName
                          : "Transfer complete"
                      : o.amount
                        ? "Earlier simulated order"
                        : "No payment"}
                  </span>
                </div>
                <strong
                  className={o.transferAt && seller ? "incoming" : undefined}
                >
                  {o.transferAt ? (buyer ? "− " : seller ? "+ " : "") : ""}
                  {o.amount ? money(o.amount) : "Free"}
                </strong>
                <button onClick={() => openReceipt(o.id)}>
                  {o.amount ? "View receipt" : "View details"}
                </button>
              </article>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
export function Receipt({ order, listing, role, open, download, goto }) {
  const buyer = role === "Buyer",
    paid = order.amount > 0;
  return (
    <div className="receiptPage">
      <section className="receiptCard">
        <div className="receiptSeal">
          <Icon name="check" />
        </div>
        <h2>{paid ? "Simulated payment complete" : "Free library addition"}</h2>
        <p>
          {paid
            ? order.transferAt
              ? money(order.amount) +
                " in demo funds transferred. No real money was charged."
              : "Simulated purchase. No real money was charged."
            : "This resource is free."}
        </p>
        <div className="receiptResource">
          <small>
            NoteNest · {order.moduleCode || "Study resources"}
            {order.resourceKind && " · " + order.resourceKind}
          </small>
          <h3>{order.title}</h3>
        </div>
        <dl className="payFacts">
          <div>
            <dt>Transaction ID</dt>
            <dd>{reference(order)}</dd>
          </div>
          <div>
            <dt>Date and time</dt>
            <dd>{date(order.createdAt, true)}</dd>
          </div>
          {order.buyerName && (
            <div>
              <dt>Buyer</dt>
              <dd>{order.buyerName}</dd>
            </div>
          )}
          {order.sellerName && (
            <div>
              <dt>Seller</dt>
              <dd>{order.sellerName}</dd>
            </div>
          )}
          <div>
            <dt>Payment method</dt>
            <dd>{methodName(order)}</dd>
          </div>
          <div className="payTotal">
            <dt>Total</dt>
            <dd>{paid ? money(order.amount) : "Free"}</dd>
          </div>
        </dl>
        {order.transferAt && (
          <div className="transferPreview receiptTransfer">
            <b>Demo transfer completed</b>
            <p>
              {order.buyerName} → {order.sellerName} · {money(order.amount)}
            </p>
            {order.balanceAfter !== null && (
              <div>
                <span>Your balance after transfer</span>
                <strong>{money(order.balanceAfter)}</strong>
              </div>
            )}
          </div>
        )}
        {buyer &&
          (!listing?.purchased ? (
            <p>This resource is currently unavailable.</p>
          ) : listing.pickup ? (
            <p>Campus pickup · {listing.pickup}</p>
          ) : (
            <p className="receiptAccess">
              Full PDF unlocked and saved to Library.
            </p>
          ))}
        <div className="receiptActions">
          {buyer && !!listing?.purchased && !listing.pickup && (
            <>
              <button
                className="primary"
                onClick={() => download(order.listing)}
              >
                Download PDF
              </button>
              <button onClick={() => open(order.listing, "Resource")}>
                Read PDF
              </button>
            </>
          )}
          <button onClick={() => window.print()}>
            <Icon name="print" />
            {paid ? "Print receipt" : "Print details"}
          </button>
        </div>
      </section>
      <div className="receiptLinks">
        {buyer && <button onClick={() => goto("Library")}>Open Library</button>}
        <button
          onClick={() => goto(role === "Seller" ? "Sales" : "Transactions")}
        >
          {role === "Seller" ? "View sales" : "View transactions"}
        </button>
      </div>
    </div>
  );
}
