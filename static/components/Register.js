export default {
    template: `
    <div>
  <div class="navbar navbar-light bg-light">
            <router-link to="/" class="btn my-2 mx-1 text-left">🚗 Vehicle Parking App</router-link>
  </div>

  <div class="row border">
    <div class="col" style="height: 750px; my-auto">
      <div class="border mx-auto mt-5 shadow-lg px-4" style="height: auto; width: 300px;">
        <div class="bg-light text-primary py-1">
          <h2 class="text-center my-1">Registration Form</h2>
        </div>

        <form @submit.prevent="addUser" ref="registrationForm">
          <div class="mx-2 mb-3">
            <label for="user_name" class="form-label">Username</label>
            <input type="text" class="form-control" id="user_name" v-model="formData.user_name" required />
          </div>

          <div class="mx-2 mb-3">
            <label for="email" class="form-label">Email address</label>
            <input type="email" class="form-control" id="email" v-model="formData.email" required placeholder="name@example.com" />
          </div>

          <div class="mx-2 mb-3">
            <label for="password" class="form-label">Password</label>
            <input type="password" class="form-control" id="password" v-model="formData.password" required />
          </div>
            <p class="mx-auto text-center">Already have an account? <router-link to="/login"><span>Login</span></a></p>
          <div class="mx-2 mb-3 text-center">
            <button class="btn btn-primary w-100" type="submit">Register</button>
          </div>
        </form>

      </div>
    </div>
  </div>
</div>

    `,
    data : function(){                  // function because every user should own their fresh new object with no interference.
        return {
            formData : {
                email : "",
                password : "",
                user_name : "",
                message : ""
            }
        }
    },
    methods : {
        addUser : function(){
            // console.log(this.formData)
            fetch('/api/register',{
                method: 'POST',
                headers: {
                    "Content-Type" : "application/json"
                },
                body : JSON.stringify(this.formData)            // the data goes in the form of JSON string because backend wnat it to be json
            })
            .then(response => response.json())
            .then(data => {
                    alert(data.message)
                this.$router.push('/') 
            })
        }
    }

}