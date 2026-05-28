import axios from 'axios';

async function main() {
  try {
    const res = await axios.post('http://localhost:3000/api/v1/auth/login', {
      email: 'test@example.com',
      password: 'password123'
    }, { validateStatus: () => true });
    
    // We can't easily login without a real user, so let's just use the service directly.
    console.log('Use service instead');
  } catch (e) {
    console.error(e.message);
  }
}
main();
