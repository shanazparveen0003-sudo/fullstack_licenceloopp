import { useCallback, useEffect, useState } from "react";
import "./App.css";
import "./Login.css";
import { apiRequest, getToken } from "./api";
import AuthScreen from "./components/AuthScreen";
import LicenseForm from "./components/LicenseForm";
import RenewModal from "./components/RenewModal";
import SettingsPanel from "./components/SettingsPanel";
import { dateText, daysLeft, downloadLicensesCsv, maskKey, money } from "./utils/format";

function Status({ value }) {
  const cls =
    value === "Expired"
      ? "expired-status"
      : value === "Expiring"
        ? "warning-status"
        : value === "Pending"
          ? "pending-status"
          : "active-status";
  return <span className={`status ${cls}`}>{value}</span>;
}

function AnalyticsCharts({ stats, spendByVendor, currency }) {
  const total = Math.max(stats.total, 1);
  const maxSpend = Math.max(...spendByVendor.map((v) => v.totalCost), 1);
  const segments = [
    { label: "Active", count: stats.active, cls: "bar-active" },
    { label: "Expiring", count: stats.expiring, cls: "bar-expiring" },
    { label: "Expired", count: stats.expired, cls: "bar-expired" },
    { label: "Pending", count: stats.pending || 0, cls: "bar-pending" },
  ];

  return (
    <section className="content-grid charts-grid">
      <div className="panel">
        <h3>Status Breakdown</h3>
        <p>Distribution across all registered licenses</p>
        {stats.total > 0 ? (
          <>
            <div className="stacked-bar" aria-label="License status distribution">
              {segments.map(
                (seg) =>
                  seg.count > 0 && (
                    <div
                      key={seg.label}
                      className={`stacked-segment ${seg.cls}`}
                      style={{ width: `${(seg.count / total) * 100}%` }}
                      title={`${seg.label}: ${seg.count}`}
                    />
                  )
              )}
            </div>
            <div className="legend-list">
              {segments.map((seg) => (
                <div className="legend-item" key={seg.label}>
                  <span>
                    <i className={`legend-dot ${seg.cls}`} />
                    {seg.label}
                  </span>
                  <strong>{seg.count}</strong>
                </div>
              ))}
            </div>
          </>
        ) : (
          <p className="empty-cell">Add licenses to view status breakdown.</p>
        )}
      </div>

      <div className="panel">
        <h3>Top Vendors by Spend</h3>
        <p>Highest total license spend</p>
        {spendByVendor.length > 0 ? (
          <div className="bar-chart">
            {spendByVendor.map((v) => (
              <div className="bar-row" key={v.vendor}>
                <div className="bar-label">
                  <span>{v.vendor}</span>
                  <strong>{money(v.totalCost, currency)}</strong>
                </div>
                <div className="bar-track">
                  <div
                    className="bar-fill"
                    style={{ width: `${Math.max(4, (v.totalCost / maxSpend) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="empty-cell">No vendor spend data yet.</p>
        )}
      </div>
    </section>
  );
}

const EMPTY_STATS = {
  total: 0,
  active: 0,
  expiring: 0,
  expired: 0,
  pending: 0,
  totalSpend: 0,
  monthlySpend: 0,
  totalSeats: 0,
  usedSeats: 0,
};

function App() {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(() => Boolean(getToken()));
  const [page, setPage] = useState("Dashboard");

  const [licenses, setLicenses] = useState([]);
  const [allLicenses, setAllLicenses] = useState([]);
  const [recent, setRecent] = useState([]);
  const [stats, setStats] = useState(EMPTY_STATS);
  const [upcoming, setUpcoming] = useState([]);
  const [spendByVendor, setSpendByVendor] = useState([]);
  const [vendors, setVendors] = useState([]);
  const [warningDays, setWarningDays] = useState(30);

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");
  const [vendorFilter, setVendorFilter] = useState("");

  const [editing, setEditing] = useState(null);
  const [renewing, setRenewing] = useState(null);
  const [revealedKeys, setRevealedKeys] = useState({});
  const [copiedId, setCopiedId] = useState("");

  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const currency = user?.currency || "INR";

  const logout = useCallback(() => {
    localStorage.removeItem("licenseloop_token");
    setUser(null);
    setLicenses([]);
    setAllLicenses([]);
    setRecent([]);
    setPage("Dashboard");
  }, []);

  useEffect(() => {
    if (!getToken()) return;
    apiRequest("/auth/me")
      .then((result) => setUser(result.user))
      .catch(() => logout())
      .finally(() => setChecking(false));
  }, [logout]);

  const applyDashboardData = useCallback(([dashboard, licenseData, vendorData]) => {
    setError("");
    setStats(dashboard.stats);
    setRecent(dashboard.recent);
    setUpcoming(dashboard.upcoming);
    setSpendByVendor(dashboard.spendByVendor || []);
    setWarningDays(dashboard.warningDays || 30);
    setAllLicenses(licenseData.licenses);
    setVendors(vendorData.vendors);
  }, []);

  const fetchDashboardBundle = useCallback(
    () =>
      Promise.all([
        apiRequest("/licenses/dashboard"),
        apiRequest("/licenses"),
        apiRequest("/licenses/vendors"),
      ]),
    []
  );

  const loadDashboard = useCallback(async () => {
    const data = await fetchDashboardBundle();
    applyDashboardData(data);
  }, [fetchDashboardBundle, applyDashboardData]);

  const loadLicenses = useCallback(async () => {
    const params = new URLSearchParams();
    if (search.trim()) params.set("search", search.trim());
    if (filter !== "All") params.set("status", filter);
    if (vendorFilter) params.set("vendor", vendorFilter);
    const data = await apiRequest(`/licenses?${params.toString()}`);
    setLicenses(data.licenses);
  }, [search, filter, vendorFilter]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    fetchDashboardBundle()
      .then((data) => {
        if (active) applyDashboardData(data);
      })
      .catch((err) => {
        if (active) setError(err.message);
      });
    return () => {
      active = false;
    };
  }, [user, fetchDashboardBundle, applyDashboardData]);

  useEffect(() => {
    if (!user || page !== "All Licenses") return;
    const timer = setTimeout(() => loadLicenses().catch((err) => setError(err.message)), 250);
    return () => clearTimeout(timer);
  }, [user, page, loadLicenses]);

  async function saveLicense(form) {
    setBusy(true);
    setError("");
    setNotice("");
    const wasEditing = Boolean(editing);
    try {
      if (editing) {
        await apiRequest(`/licenses/${editing._id}`, { method: "PUT", body: JSON.stringify(form) });
      } else {
        await apiRequest("/licenses", { method: "POST", body: JSON.stringify(form) });
      }
    } finally {
      setBusy(false);
    }

    setEditing(null);
    setPage("All Licenses");
    setNotice(wasEditing ? "License updated." : "License saved.");
    try {
      await Promise.all([loadDashboard(), loadLicenses()]);
    } catch (err) {
      setError(err.message);
    }
  }

  async function renewLicense(id, payload) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await apiRequest(`/licenses/${id}/renew`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      });
    } finally {
      setBusy(false);
    }

    setRenewing(null);
    setNotice("License renewed successfully.");
    try {
      await Promise.all([loadDashboard(), loadLicenses()]);
    } catch (err) {
      setError(err.message);
    }
  }

  async function deleteLicense(id) {
    if (!window.confirm("Are you sure you want to delete this license?")) return;
    try {
      await apiRequest(`/licenses/${id}`, { method: "DELETE" });
      setNotice("License deleted.");
      await Promise.all([loadDashboard(), loadLicenses()]);
    } catch (err) {
      setError(err.message);
    }
  }

  async function loadSampleData() {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await apiRequest("/licenses/seed", { method: "POST", body: JSON.stringify({}) });
      setNotice(result.message);
      await Promise.all([loadDashboard(), loadLicenses()]);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function copyLicenseKey(item) {
    try {
      await navigator.clipboard.writeText(item.licenseKey);
      setCopiedId(item._id);
      setTimeout(() => setCopiedId((prev) => (prev === item._id ? "" : prev)), 1500);
    } catch {
      setError("Could not copy license key to clipboard.");
    }
  }

  function toggleRevealKey(id) {
    setRevealedKeys((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  function openVendorLicenses(vendorName) {
    setVendorFilter(vendorName);
    setSearch("");
    setFilter("All");
    setPage("All Licenses");
    setNotice("");
    setError("");
  }

  async function navigate(next) {
    setPage(next);
    setNotice("");
    setError("");
    setEditing(null);
    if (next !== "All Licenses") setVendorFilter("");
    if (next === "Vendors") {
      try {
        const data = await apiRequest("/licenses/vendors");
        setVendors(data.vendors);
      } catch (err) {
        setError(err.message);
      }
    } else if (next === "Dashboard" || next === "Renewals" || next === "Reports") {
      try {
        await loadDashboard();
      } catch (err) {
        setError(err.message);
      }
    }
  }

  if (checking) return <div className="loading-screen">Loading LicenseLoop...</div>;
  if (!user) return <AuthScreen onAuthenticated={setUser} />;

  const menu = ["Dashboard", "Add License", "All Licenses", "Renewals", "Vendors", "Reports", "Settings"];
  const renewalList = allLicenses
    .filter((x) => x.status === "Expired" || x.status === "Expiring")
    .sort((a, b) => new Date(a.expiryDate) - new Date(b.expiryDate));

  return (
    <div className="app">
      <aside className="sidebar">
        <h2 className="logo">License<span>Loop</span></h2>
        <p className="menu-title">MAIN MENU</p>
        <nav>
          {menu.map((item) => (
            <button
              key={item}
              className={page === item ? "nav-item active" : "nav-item"}
              onClick={() => navigate(item)}
            >
              {item}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-user">
            <div className="avatar">{user.name?.[0]?.toUpperCase() || "U"}</div>
            <div>
              <strong>{user.name}</strong>
              <small>{user.email}</small>
            </div>
          </div>
          <button className="nav-item logout-button" onClick={logout}>↪ Logout</button>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div>
            <h1>{page}</h1>
            <p>LicenseLoop</p>
          </div>
          <div className="profile">
            <div className="avatar">{user.name?.[0]?.toUpperCase() || "U"}</div>
            <div>
              <strong>{user.name}</strong>
              <small>{currency} • {warningDays}d alert</small>
            </div>
          </div>
        </header>

        {notice && <div className="notice">{notice}</div>}
        {error && <div className="form-error page-error">{error}</div>}

        {page === "Dashboard" && (
          <>
            <section className="stats">
              <div className="stat-card">
                <p>Total Licenses</p>
                <h2>{stats.total}</h2>
                <small>All registered licenses</small>
              </div>
              <div className="stat-card">
                <p>Active Licenses</p>
                <h2>{stats.active}</h2>
                <small className="green">● More than {warningDays} days left</small>
              </div>
              <div className="stat-card">
                <p>Expiring Soon</p>
                <h2>{stats.expiring}</h2>
                <small className="orange">● Within {warningDays} days</small>
              </div>
              <div className="stat-card">
                <p>Expired Licenses</p>
                <h2>{stats.expired}</h2>
                <small className="red">● Requires attention</small>
              </div>
            </section>

            <section className="summary-strip">
              <div>
                <span>Total license spend</span>
                <strong>{money(stats.totalSpend, currency)}</strong>
              </div>
              <div>
                <span>Est. monthly spend</span>
                <strong>{money(stats.monthlySpend, currency)}</strong>
              </div>
              <div>
                <span>Seats used</span>
                <strong>{stats.usedSeats} / {stats.totalSeats}</strong>
              </div>
              <div>
                <span>Vendors</span>
                <strong>{vendors.length}</strong>
              </div>
              <div className="header-actions" style={{ marginLeft: "auto" }}>
                {stats.total === 0 && (
                  <button
                    type="button"
                    className="secondary-button"
                    disabled={busy}
                    onClick={loadSampleData}
                  >
                    {busy ? "Loading..." : "Load Sample Data"}
                  </button>
                )}
                <button onClick={() => navigate("Add License")}>＋ Add License</button>
              </div>
            </section>

            <AnalyticsCharts stats={stats} spendByVendor={spendByVendor} currency={currency} />

            <section className="content-grid">
              <div className="panel">
                <div className="section-heading">
                  <div>
                    <h3>Recent Licenses</h3>
                    <p>Your latest saved records</p>
                  </div>
                  <button className="text-button" onClick={() => navigate("All Licenses")}>
                    View all
                  </button>
                </div>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Software</th>
                        <th>Vendor</th>
                        <th>Seats</th>
                        <th>Expiry</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {recent.slice(0, 5).map((item) => (
                        <tr key={item._id}>
                          <td>{item.software}</td>
                          <td>{item.vendor}</td>
                          <td>{item.usedSeats}/{item.totalSeats}</td>
                          <td>{dateText(item.expiryDate)}</td>
                          <td><Status value={item.status} /></td>
                        </tr>
                      ))}
                      {!recent.length && (
                        <tr>
                          <td colSpan="5" className="empty-cell">
                            No licenses yet. Add your first license.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="panel">
                <h3>Upcoming Renewals</h3>
                <p>Expiring within the next {warningDays} days</p>
                {upcoming.map((item) => (
                  <div className="renewal-item" key={item._id}>
                    <div>
                      <strong>{item.software}</strong>
                      <small>{item.vendor}</small>
                    </div>
                    <span>{Math.max(0, daysLeft(item.expiryDate))} days</span>
                  </div>
                ))}
                {!upcoming.length && <p className="empty-cell">No upcoming renewals.</p>}
              </div>
            </section>
          </>
        )}

        {page === "Add License" && (
          <LicenseForm
            key={editing?._id || "new"}
            initial={editing}
            currency={currency}
            busy={busy}
            onSave={saveLicense}
            onCancel={() => {
              setEditing(null);
              navigate("Dashboard");
            }}
          />
        )}

        {page === "All Licenses" && (
          <section className="panel">
            <div className="section-heading">
              <div>
                <h3>All Licenses</h3>
                <p>Manage keys, seats, billing cycles, and renewals.</p>
              </div>
              <div className="header-actions">
                <button
                  type="button"
                  className="secondary-button"
                  disabled={!licenses.length}
                  onClick={() => downloadLicensesCsv(licenses)}
                >
                  ⬇ Export CSV
                </button>
                <button onClick={() => { setEditing(null); setPage("Add License"); }}>
                  ＋ Add License
                </button>
              </div>
            </div>

            <div className="toolbar">
              <input
                placeholder="Search software, vendor, or assignee..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <select value={filter} onChange={(e) => setFilter(e.target.value)}>
                <option>All</option>
                <option>Active</option>
                <option>Expiring</option>
                <option>Expired</option>
                <option>Pending</option>
              </select>
              {vendorFilter && (
                <button
                  type="button"
                  className="filter-chip"
                  onClick={() => setVendorFilter("")}
                >
                  Vendor: {vendorFilter} ✕
                </button>
              )}
            </div>

            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Software</th>
                    <th>Vendor</th>
                    <th>License Key</th>
                    <th>Seats / Assignee</th>
                    <th>Expiry</th>
                    <th>Cost / Cycle</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {licenses.map((item) => {
                    const shown = Boolean(revealedKeys[item._id]);
                    return (
                      <tr key={item._id}>
                        <td>
                          <strong>{item.software}</strong>
                          {item.autoRenew && <div className="sub-meta">Auto-renew</div>}
                        </td>
                        <td>{item.vendor}</td>
                        <td className="key-cell">
                          <div className="key-box">
                            <span>{shown ? item.licenseKey : maskKey(item.licenseKey)}</span>
                            <button
                              type="button"
                              className="tiny-button"
                              onClick={() => toggleRevealKey(item._id)}
                            >
                              {shown ? "Hide" : "Show"}
                            </button>
                            <button
                              type="button"
                              className="tiny-button"
                              onClick={() => copyLicenseKey(item)}
                            >
                              {copiedId === item._id ? "Copied" : "Copy"}
                            </button>
                          </div>
                        </td>
                        <td>
                          <div>{item.usedSeats}/{item.totalSeats} seats</div>
                          {item.assignedTo && <div className="sub-meta">{item.assignedTo}</div>}
                        </td>
                        <td>{dateText(item.expiryDate)}</td>
                        <td>
                          <div>{money(item.cost, currency)}</div>
                          <div className="sub-meta">{item.billingCycle || "Annual"}</div>
                        </td>
                        <td><Status value={item.status} /></td>
                        <td>
                          <div className="row-actions">
                            <button
                              className="small-button"
                              onClick={() => { setEditing(item); setPage("Add License"); }}
                            >
                              Edit
                            </button>
                            <button
                              className="small-button renew-button"
                              onClick={() => setRenewing(item)}
                            >
                              Renew
                            </button>
                            <button
                              className="small-button danger-button"
                              onClick={() => deleteLicense(item._id)}
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {!licenses.length && (
                    <tr>
                      <td colSpan="8" className="empty-cell">No licenses match your search.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {page === "Renewals" && (
          <section className="panel">
            <h3>Renewal Center</h3>
            <p>Licenses already expired or expiring in the next {warningDays} days.</p>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Software</th>
                    <th>Vendor</th>
                    <th>Expiry Date</th>
                    <th>Time</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {renewalList.map((x) => (
                    <tr key={x._id}>
                      <td>{x.software}</td>
                      <td>{x.vendor}</td>
                      <td>{dateText(x.expiryDate)}</td>
                      <td>
                        {daysLeft(x.expiryDate) < 0
                          ? `${Math.abs(daysLeft(x.expiryDate))} days overdue`
                          : `${daysLeft(x.expiryDate)} days left`}
                      </td>
                      <td><Status value={x.status} /></td>
                      <td>
                        <button
                          type="button"
                          className="small-button renew-button"
                          onClick={() => setRenewing(x)}
                        >
                          Renew Now
                        </button>
                      </td>
                    </tr>
                  ))}
                  {!renewalList.length && (
                    <tr>
                      <td colSpan="6" className="empty-cell">No renewals need attention.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {page === "Vendors" && (
          <section className="panel">
            <h3>Vendor Management</h3>
            <p>Click any vendor to view its licenses.</p>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Vendor</th>
                    <th>Licenses</th>
                    <th>Health</th>
                    <th>Seats Used</th>
                    <th>Next Expiry</th>
                    <th>Total Spend</th>
                  </tr>
                </thead>
                <tbody>
                  {vendors.map((v) => (
                    <tr
                      key={v.vendor}
                      className="clickable-row"
                      onClick={() => openVendorLicenses(v.vendor)}
                    >
                      <td><strong>{v.vendor}</strong></td>
                      <td>{v.count}</td>
                      <td>
                        {v.activeCount} active
                        {v.expiringCount ? ` • ${v.expiringCount} expiring` : ""}
                        {v.expiredCount ? ` • ${v.expiredCount} expired` : ""}
                      </td>
                      <td>{v.usedSeats}/{v.totalSeats}</td>
                      <td>{v.nextExpiry ? dateText(v.nextExpiry) : "—"}</td>
                      <td>{money(v.totalCost, currency)}</td>
                    </tr>
                  ))}
                  {!vendors.length && (
                    <tr>
                      <td colSpan="6" className="empty-cell">
                        No vendors yet. Add a license to create your vendor list.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {page === "Reports" && (
          <>
            <section className="panel">
              <div className="section-heading">
                <div>
                  <h3>License Reports</h3>
                  <p>Summary calculated from your saved license records.</p>
                </div>
                <div className="header-actions">
                  <button
                    type="button"
                    className="secondary-button"
                    disabled={!allLicenses.length}
                    onClick={() => downloadLicensesCsv(allLicenses, "licenseloop-report.csv")}
                  >
                    ⬇ Download CSV
                  </button>
                  <button className="secondary-button" onClick={() => window.print()}>
                    Print / Save PDF
                  </button>
                </div>
              </div>

              <div className="report-grid">
                <div><span>Total records</span><strong>{stats.total}</strong></div>
                <div><span>Active</span><strong>{stats.active}</strong></div>
                <div><span>Expiring soon</span><strong>{stats.expiring}</strong></div>
                <div><span>Expired</span><strong>{stats.expired}</strong></div>
                <div><span>Vendor count</span><strong>{vendors.length}</strong></div>
                <div><span>Seat utilization</span><strong>{stats.usedSeats} / {stats.totalSeats}</strong></div>
                <div><span>Est. monthly spend</span><strong>{money(stats.monthlySpend, currency)}</strong></div>
                <div><span>Total spend</span><strong>{money(stats.totalSpend, currency)}</strong></div>
              </div>
            </section>

            <AnalyticsCharts stats={stats} spendByVendor={spendByVendor} currency={currency} />
          </>
        )}

        {page === "Settings" && (
          <SettingsPanel
            user={user}
            onUserUpdated={(updatedUser) => setUser(updatedUser)}
          />
        )}
      </main>

      {renewing && (
        <RenewModal
          license={renewing}
          currency={currency}
          busy={busy}
          onRenew={renewLicense}
          onClose={() => setRenewing(null)}
        />
      )}
    </div>
  );
}

export default App;
