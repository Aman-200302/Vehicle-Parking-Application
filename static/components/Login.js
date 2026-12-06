export default {
    props : ['loggedIn'],
    template: `
    <div>
        <div class="navbar navbar-light bg-light">
            <router-link to="/" class="btn my-2 mx-1 text-left">🚗 Vehicle Parking App</router-link>
        </div>
        <div class="row border">
            <div class="col" style="height: 750px;">
                <div class="border mx-auto mt-5 shadow-lg px-4" style="height: 400px; width: 300px; ">
                    <div>
                        <div class="bg-light text-primary py-1">
                        <h2 class="text-center my-4">Login Form</h2>
                        </div>
                        <p class="text-danger text-center">{{ message }}</p>
                         <form @submit.prevent="loginUser" ref="registrationForm">
                            <div class="mx-2 mb-3">
                                <label for="email" class="form-label">Email address</label>
                                <input type="email" class="form-control" id="email" v-model="formData.email" required placeholder="name@example.com"/>
                            </div>

                            <div class="mx-2 mb-3">
                                <label for="password" class="form-label">Password</label>
                                <input type="password" class="form-control" id="password" v-model="formData.password" required />
                            </div>
                            <p class="mx-auto text-center">Create an account. <router-link to="/register"><span>Register</span></a></p>
                            <div class="mx-2 mb-3 text-center ">
                                <button class="btn btn-primary w-100" type="submit">Login</button>
                            </div>
                        </form>
                    </div>
                </div>

            </div>
        </div>
    </div>    
    `,
    data : function(){                  // function because every user should own their fresh new object with no interference.
        return {
            formData : {
                email : "",
                password : ""
            },
            message : ""
        }
    },
    methods : {
        loginUser: function () {
  fetch('/api/login', {
    method: 'POST',
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(this.formData)
  })
    .then(response => response.json())
    .then(data => {
      if (data['auth-token']) {
        localStorage.setItem('auth-token', data['auth-token']);
        localStorage.setItem('user-name', data.user_name);
        localStorage.setItem('user_id', data.id);
        const role = data.roles.includes('Admin') ? 'Admin' : 'User';
        this.$store.commit("login", role);

        // Ensure Vuex is updated before navigation
        this.$nextTick(() => {
          if (data.roles.includes('Admin')) {
            this.$router.push('/admin');
          } else {
            this.$router.push('/user');
          }
        });
      } else {
        this.message = data.message;
        console.log("Login failed:", this.message);
      }
    });
}

    }

}