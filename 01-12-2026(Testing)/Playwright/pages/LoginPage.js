export class LoginPage {
  constructor(page) {
    this.page = page;

    // Locators
    this.emailInput = page.getByLabel('Email');
    this.passwordInput = page.getByLabel('Password');

    this.loginButton = page.getByRole('button', {
      name: 'Login',
      exact: true
    });

    this.errorMessage = page.getByRole('alert');
    this.dashboardHeading = page.getByRole('heading', {
      name: 'Dashboard'
    });
  }

  // Open login page
  async open() {
    await this.page.goto('/');
  }

  // Enter email
  async enterEmail(email) {
    await this.emailInput.fill(email);
  }

  // Enter password
  async enterPassword(password) {
    await this.passwordInput.fill(password);
  }

  // Click login
  async clickLogin() {
    await this.loginButton.click();
  }

  // Complete login
  async login(email, password) {
    await this.enterEmail(email);
    await this.enterPassword(password);
    await this.clickLogin();
  }
}
