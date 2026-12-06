export default {
  template: `
    <div>
      <div class="navbar navbar-expand-lg navbar-light bg-light border-bottom mb-4 px-4 shadow-sm justify-content-between">
      <router-link to="/admin" class="navbar-brand fw-bold">🚗 Vehicle Parking App</router-link>

      <div class="d-flex">
        <router-link to="/admin" class="btn btn-outline-primary mx-1">Home</router-link>
      </div>
    </div>

      <h3 class="text-center mb-3">Registered Users</h3>
      <div v-if="users.length === 0" class="alert alert-warning text-center">
        No users found.
      </div>
      <div v-else>
        <table class="table table-bordered table-hover">
          <thead class="table-light">
            <tr>
              <th>#</th>
              <th>User Name</th>
              <th>Email</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(user, index) in users" :key="user.id">
              <td>{{ index + 1 }}</td>
              <td>{{ user.user_name }}</td>
              <td>{{ user.email }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  `,

  data() {
    return {
      users: [],
    };
  },

  methods: {
    fetchUsers() {
      fetch("/admin/users", {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          "Authentication-Token": localStorage.getItem("auth-token"),
        },
      }).then((response) => response.json())
        .then((data) => {
            console.log(data);
          this.users = data.slice(1); // Skip the first element which is the admin user
        })
        .catch((err) => {
          alert("You are not authorized to view this page. Please login as Admin.");
          this.$router.push("/login");
        });
    }
  },

  mounted() {
    this.fetchUsers();
  },
};

