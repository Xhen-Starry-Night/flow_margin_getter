const puppeteer = require('puppeteer');

async function extractRemainingData() {
  let browser;

  try {
    // Use the Chromium installation found on the system
    const executablePath = '/usr/sbin/chromium';

    browser = await puppeteer.launch({
      executablePath,
      headless: false, // Set to true if you want to run without showing the browser
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-web-security',
        '--disable-features=VizDisplayCompositor'
      ]
    });

    // Create a new page
    const page = await browser.newPage();

    // Set viewport size (optional)
    await page.setViewport({ width: 1280, height: 800 });

    // Navigate to the login page
    console.log('Navigating to the login page...');
    await page.goto('http://industry1.tzc10086.cn/index.html#/pages/index/login', {
      waitUntil: 'networkidle2',
      timeout: 30000
    });

    // Add a helper function for retries
    // Helper function to sleep/wait
    const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

    const retryOperation = async (operation, maxRetries, delay, operationName) => {
      let attempts = 0;
      while (attempts < maxRetries) {
        try {
          console.log(`${operationName} - Attempt ${attempts + 1}/${maxRetries}`);
          const result = await operation();
          console.log(`${operationName} succeeded on attempt ${attempts + 1}`);
          return result;
        } catch (error) {
          attempts++;
          console.log(`${operationName} failed on attempt ${attempts}:`, error.message);

          if (attempts >= maxRetries) {
            console.error(`${operationName} failed after ${maxRetries} attempts`);
            throw error;
          }

          console.log(`Waiting ${delay}ms before next attempt...`);
          await new Promise(resolve => setTimeout(resolve, delay));
        }
      }
    };

    // Wait for the page to load completely
    console.log('Waiting for the phone number input field...');

    // Retry filling the phone number input
    await retryOperation(async () => {
      // Using the exact selectors based on the HTML provided in the task
      const inputSelector = '.u-input__content__field-wrapper__field input[type="text"]';
      await page.waitForSelector(inputSelector, { timeout: 10000 });

      // Fill in the phone number
      await page.type(inputSelector, '8986062362010691109');
    }, 3, 2000, 'Filling phone number');

    // Find and click the login button with retries
    console.log('Finding the login button...');

    await retryOperation(async () => {
      // According to the HTML, the login button has these classes: u-button u-reset-button u-button--circle u-button--normal
      const buttonSelector = 'uni-button.u-button--circle';

      // Try to find the button by class first
      if (await page.$(buttonSelector)) {
        await page.waitForSelector(buttonSelector, { timeout: 5000 });
        // Add a delay of 50ms after filling the number before clicking login
        console.log('Waiting 50ms before clicking login button...');
        await new Promise(resolve => setTimeout(resolve, 50));
        console.log('Clicking the login button...');
        await page.click(buttonSelector);
      } else {
        // Alternative approach: find button by text content
        await page.waitForSelector('uni-button', { timeout: 5000 });
        // Add a delay of 50ms after filling the number before clicking login
        console.log('Waiting 50ms before clicking login button...');
        await new Promise(resolve => setTimeout(resolve, 50));
        // Click the button that contains the text "登录"
        await page.evaluate(() => {
          const buttons = Array.from(document.querySelectorAll('uni-button'));
          const loginButton = buttons.find(btn => btn.textContent && btn.textContent.includes('登录'));
          if (loginButton) {
            loginButton.click();
          } else {
            // Default to clicking the first button if none has "登录" text
            document.querySelector('uni-button').click();
          }
        });
      }
    }, 3, 2000, 'Clicking login button');

    // Wait for navigation to the info page with retries
    console.log('Waiting for the information page to load...');

    await retryOperation(async () => {
      // Wait for the navigation, but since waitForNavigation can only be used once after a trigger,
      // we'll wait for a specific element on the next page to appear
      await page.waitForSelector('.card_content_taocan_detail', { timeout: 20000 });
    }, 3, 3000, 'Loading information page');
    
    // Wait for the remaining data elements to be loaded
    console.log('Waiting for the remaining data information...');
    await page.waitForSelector('.card_content_taocan_detail', { timeout: 15000 });
    
    // Extract the package information
    const result = await page.evaluate(() => {
      // Look for the remaining data information
      const detailElement = document.querySelector('.card_content_taocan_detail');
      const textElements = detailElement ? detailElement.querySelectorAll('uni-view, uni-text') : [];
      
      let remainingText = '';
      let packageName = '';
      let usedData = '';
      
      // Find the element with remaining data information
      for (let element of textElements) {
        const textContent = element.textContent || '';
        if (textContent.includes('剩余')) {
          remainingText = textContent.trim();
        } else if (textContent.includes('已用')) {
          usedData = textContent.trim();
        }
      }
      
      // Also get the package name
      const packageElement = document.querySelector('.card_content_taocan_name_1 uni-text');
      if (packageElement) {
        packageName = packageElement.textContent || '';
      }
      
      return {
        packageName,
        usedData,
        remainingText
      };
    });
    
    if (result.remainingText) {
      console.log('=== PACKAGE INFORMATION ===');
      console.log('Package Name:', result.packageName);
      console.log('Used Data:', result.usedData.replace('已用', '').trim());

      // Extract and format remaining data
      const remainingPart = result.remainingText.split('共')[0].replace('剩余', '').trim();
      const remainingFormatted = remainingPart.endsWith('/') ? remainingPart.slice(0, -1) : remainingPart;
      console.log('Remaining Data:', remainingFormatted);

      const totalPart = result.remainingText.split('共')[1] || '';
      const totalFormatted = totalPart.endsWith('）') ? totalPart.slice(0, -1) : totalPart;
      console.log('Total Package:', totalFormatted);

      console.log('=========================');
    } else {
      console.log('Could not find the remaining data information.');
      console.error('Error: Could not extract remaining data');
    }
    
    return result;
  } catch (error) {
    console.error('An error occurred:', error);
    throw error;
  } finally {
    // Close the browser
    if (browser) {
      await browser.close();
    }
  }
}

// Run the extraction
extractRemainingData()
  .then(result => {
    console.log('Script completed successfully.');
  })
  .catch(error => {
    console.error('Script failed:', error);
    process.exit(1);
  });