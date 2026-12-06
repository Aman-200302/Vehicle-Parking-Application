export default {
  template: `
  <div>
    <!-- Navbar -->
    <div class="navbar navbar-expand-lg navbar-light bg-light border-bottom mb-4 px-4 shadow-sm justify-content-between">
      <router-link to="/user" class="navbar-brand fw-bold">🚗 Vehicle Parking App</router-link>
      <div class="d-flex">
        <router-link to="/user" class="btn btn-outline-primary mx-1">Home</router-link>
        <button class="btn btn-outline-danger mx-1" @click="logout">Logout</button>
      </div>
    </div>

    <div class="container">
      <h4 class="text-center mb-4">📊 Reservation Summary</h4>
      <div v-if="history.length === 0" class="alert alert-warning text-center">
        No reservation history found.
      </div>

      <div class="row" v-if="history.length > 0">
        <div class="col-md-6">
          <h5 class="text-center">Reservations per Lot</h5>
          <canvas id="countChart"></canvas>
        </div>
        <div class="col-md-6">
          <h5 class="text-center">Total Money Spent per Lot</h5>
          <canvas id="moneyChart"></canvas>
        </div>
      </div>
    </div>
  </div>
  `,

  data() {
    return {
      history: []
    };
  },

  methods: {
    logout() {
      localStorage.clear();
      this.$router.push("/login");
    },

    fetchHistory() {
      fetch("/user/history", {
        method: "GET",
        headers: {
          "Authentication-Token": localStorage.getItem("auth-token")
        }
      })
        .then(res => res.json())
        .then(data => {
          if (data === null) {
            this.history = [];
          } else {
            this.history = data;
          }
          this.$nextTick(() => {
          this.renderCharts();  // ✅ Waits until DOM updates
        });
        });
    },

    renderCharts() {
      const countCtx = document.getElementById("countChart");
      const moneyCtx = document.getElementById("moneyChart");

      if (!countCtx || !moneyCtx) {
        console.warn("Canvas elements not found yet. Skipping chart rendering.");
        return;
      }

      const lotStats = {};

      for (let r of this.history) {
        const lot = r.lot_name;
        if (!lotStats[lot]) {
          lotStats[lot] = { count: 0, totalCost: 0 };
        }
        lotStats[lot].count += 1;
        lotStats[lot].totalCost += r.cost;
      }

      const labels = Object.keys(lotStats);
      const counts = labels.map(l => lotStats[l].count);
      const totals = labels.map(l => lotStats[l].totalCost.toFixed(2));

      // Chart 1: Count
      new Chart(countCtx, {
        type: "bar",
        data: {
          labels: labels,
          datasets: [{
            label: "Reservations",
            data: counts,
            backgroundColor: "rgba(54, 162, 235, 0.7)"
          }]
        },
        options: {
          responsive: true,
          plugins: {
            title: {
              display: true,
              text: "Reservations by Lot Name"
            }
          },
          scales: {
            x: { ticks: { autoSkip: false } },
            y: { beginAtZero: true, suggestedMax: Math.ceil(Math.max(...counts) * 1.2) }
          }
        }
      });

      // Chart 2: Money
      new Chart(moneyCtx, {
        type: "bar",
        data: {
          labels: labels,
          datasets: [{
            label: "Total Spent (₹)",
            data: totals,
            backgroundColor: "rgba(255, 99, 132, 0.7)"
          }]
        },
        options: {
          responsive: true,
          plugins: {
            title: {
              display: true,
              text: "Total Money Spent per Lot"
            }
          },
          scales: {
            x: { ticks: { autoSkip: false } },
            y: { beginAtZero: true, suggestedMax: Math.ceil(Math.max(...totals) * 1.2) }
          }
        }
      });
    }

    },

  mounted() {
    this.fetchHistory();
  }
};
