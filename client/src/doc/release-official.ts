const release_official = [
  {
    version: "v1.2.8",
    date: "Dec 30, 2026",
    tag: "official",
    changes: [
      {
        type: "fix",
        text: "Fixed an issue where the page would automatically zoom in when focusing on a text field in the review form.",
      },
      {
        type: "update",
        text: "Improved Zemonie's overall stability and reliability through behind-the-scenes enhancements.",
      },
    ],
  },
  {
    version: "v1.2.7",
    date: "Dec 28, 2026",
    tag: "official",
    changes: [
      {
        type: "feature",
        text: "Added a review form, allowing users to share their feedback and help improve Zemonie.",
      },
      {
        type: "update",
        text: "Improved Zemonie's overall stability and reliability through behind-the-scenes enhancements.",
      },
    ],
  },
  {
    version: "v1.2.6",
    date: "Dec 21, 2026",
    tag: "official",
    changes: [
      {
        type: "update",
        text: "Increased the size of the budget breakdown panel, making it easier to review budget details.",
      },
      {
        type: "update",
        text: "Improved the mobile experience by making transaction details easier to view with a larger detail window.",
      },
      {
        type: "update",
        text: "Updated app dependencies to improve security, compatibility, and overall reliability.",
      },
      {
        type: "fix",
        text: "Resolved various issues and made behind-the-scenes improvements to keep Zemonie running smoothly and reliably.",
      },
    ],
  },
  {
    version: "v1.2.5",
    date: "Dec 18, 2026",
    tag: "official",
    changes: [
      {
        type: "feature",
        text: "Enhanced data security by encrypting transaction descriptions at rest to help protect your personal financial information. 🚀",
      },
      {
        type: "update",
        text: "Continued improving Zemonie's overall quality, reliability, and stability through ongoing maintenance and behind-the-scenes improvements.",
      },
    ],
  },
  {
    version: "v1.2.4",
    date: "Dec 10, 2026",
    tag: "official",
    changes: [
      {
        type: "update",
        text: "Improved contrast across dashboard components for better readability.",
      },
      {
        type: "update",
        text: "Redesigned the dashboard layout to make overall financial statistics and profile access easier to find.",
      },
      {
        type: "update",
        text: "Continued improving Zemonie's overall quality, reliability, and stability through ongoing maintenance and behind-the-scenes improvements.",
      },
    ],
  },
  {
    version: "v1.2.3",
    date: "Dec 02, 2026",
    tag: "official",
    changes: [
      {
        type: "feature",
        text: "Added an Income Breakdown chart to help you understand how your income is distributed.",
      },
      {
        type: "feature",
        text: "Introduced a list of all transactions included in each budget, making it easier to review your spending. 🚀",
      },
      {
        type: "update",
        text: "Continued improving Zemonie's overall quality, reliability, and stability through ongoing maintenance and behind-the-scenes improvements.",
      },
    ],
  },
  {
    version: "v1.2.2",
    date: "Nov 23, 2026",
    tag: "official",
    changes: [
      {
        type: "update",
        text: "Improved documentation and feature descriptions, including clearer explanations of how transaction amount encryption protects users' financial data.",
      },
      {
        type: "fix",
        text: "Fixed timezone inconsistencies between the server and users' local time that could cause budget calculations and displayed data to be inaccurate.",
      },
      {
        type: "fix",
        text: "Fixed an issue where welcome emails could be sent without the user's name.",
      },
    ],
  },
  {
    version: "v1.2.1",
    date: "Nov 15, 2026",
    tag: "official",
    changes: [
      {
        type: "feature",
        text: "Added rate limiting and Cloudflare Turnstile protection to authentication pages, including sign-in, sign-up, and password reset, to help prevent automated abuse. 🚀",
      },
      {
        type: "update",
        text: "Reduced unnecessary spacing on mobile devices to make better use of screen space and improve readability.",
      },
      {
        type: "update",
        text: "Improved homepage performance for a faster browsing experience.",
      },
      {
        type: "fix",
        text: "Fixed an issue where the password reset form's submit button could appear outside its container on mobile browsers.",
      },
      {
        type: "fix",
        text: "Fixed an issue where dashboard titles could be obscured by content when scrolling to the bottom of the page.",
      },
    ],
  },
  {
    version: "v1.2.0",
    date: "Nov 11, 2026",
    tag: "Official",
    changes: [
      {
        type: "update",
        text: "Brand-new look across the app: a fresh, easier-to-read design with clearer colors, spacing, and layouts on every page. 🚀",
      },
      {
        type: "update",
        text: "Refreshed the landing page with updated content and a new design.",
      },
      {
        type: "feature",
        text: "Dates and times now show in your own local time zone, so your transactions, budgets, charts, and insights line up with your day.",
      },
      {
        type: "feature",
        text: "Added a cookie consent pop-up so you can choose your privacy preferences, and we will remember them for your next visit.",
      },
      {
        type: "update",
        text: "Transaction dates and times are now shown in a consistent format across all transaction pages.",
      },
      {
        type: "update",
        text: "The Last 7 Days Spending chart is simpler to read, and days with no spending now clearly show zero.",
      },
      {
        type: "fix",
        text: "Fixed chart tooltips so large amounts and their transaction types no longer appear cramped.",
      },
      {
        type: "fix",
        text: "Fixed the amount field in the budget form so it looks consistent with the rest of the form.",
      },
      {
        type: "fix",
        text: "Fixed the dashboard jumping around on mobile browsers. The header now stays in place while the content scrolls smoothly below it.",
      },
      {
        type: "fix",
        text: "Fixed the size of the icon in the budget amount field.",
      },
    ],
  },
  {
    version: "v1.1.6",
    date: "Nov 01, 2026",
    tag: "Official",
    changes: [
      {
        type: "update",
        text: "Improved consistency across the app with more unified page layouts and visual styles.",
      },
      {
        type: "update",
        text: "Strengthened app reliability through expanded testing to help prevent issues and ensure features work as expected.",
      },
      {
        type: "update",
        text: "Improved the sign-up experience and overall account setup reliability.",
      },
      {
        type: "update",
        text: "Improved the stability and maintainability of the app to support future improvements.",
      },
    ],
  },
  {
    version: "v1.1.5",
    date: "Oct 22, 2026",
    tag: "Official",
    changes: [
      {
        type: "fix",
        text: "Fixed an issue that could cause the daily net amount to be calculated incorrectly.",
      },
      {
        type: "update",
        text: "Improved the reliability and stability of Zemonie with additional testing and quality improvements behind the scenes.",
      },
      {
        type: "update",
        text: "Expanded our documentation to make Zemonie easier to understand, contribute to, and maintain.",
      },
    ],
  },
  {
    version: "v1.1.4",
    date: "Oct 12, 2026",
    tag: "Official",
    changes: [
      {
        type: "feature",
        text: "Added a daily summary to the Transactions page, showing your net balance for each day based on your income and expenses. 🚀",
      },
      {
        type: "update",
        text: "Continued improving performance and reliability behind the scenes to keep Zemonie fast, stable, and reliable.",
      },
    ],
  },
  {
    version: "v1.1.3",
    date: "Oct 04, 2026",
    tag: "Official",
    changes: [
      {
        type: "feature",
        text: "Only sends a transaction update request when the transaction data has actually changed.",
      },
      {
        type: "fix",
        text: "Fixed missing colors in charts.",
      },
      {
        type: "fix",
        text: "Fixed the email verification dialog and profile page layout on mobile devices.",
      },
      {
        type: "fix",
        text: "Fixed an issue that prevented users from changing the category when updating a transaction.",
      },
    ],
  },
  {
    version: "v1.1.2",
    date: "Sep 29, 2026",
    tag: "Official",
    changes: [
      {
        type: "update",
        text: "Restructured the new transaction form by moving the amount field to the top and making it more prominent, while removing the unnecessary “Cancel” button for a simpler experience.",
      },
      {
        type: "update",
        text: "Reduced the width of transaction and budget detail popups on larger screens, such as laptops, for a cleaner layout.",
      },
    ],
  },
  {
    version: "v1.1.1",
    date: "Sep 24, 2026",
    tag: "Official",
    changes: [
      {
        type: "feature",
        text: "Added a single button for creating new transactions, making it easier to add income or expenses. 🚀",
      },
      {
        type: "feature",
        text: "Added the ability to edit existing budgets.",
      },
      {
        type: "feature",
        text: "Settings now remembers your most recently visited tab for easier navigation.",
      },
      {
        type: "update",
        text: "Improved sidebar navigation on mobile and tablet devices by keeping the menu trigger easily accessible.",
      },
      {
        type: "update",
        text: "Increased the size of transaction and budget detail popups on tablets for better readability.",
      },
      {
        type: "fix",
        text: "Fixed an issue where budgets were not automatically updated after adding a transaction.",
      },
    ],
  },
  {
    version: "v1.1.0",
    date: "Sep 07, 2026",
    tag: "Official",
    changes: [
      {
        type: "feature",
        text: "Added a forgot/reset password flow — request a reset link from the sign-in page and set a new password with a secure email link. 🚀",
      },
      {
        type: "feature",
        text: "Added email verification with a status badge, and the option to verify your email from your profile.",
      },
      {
        type: "feature",
        text: "Added a security section in Settings where you can update your password.",
      },
      {
        type: "update",
        text: "Welcome emails are now branded and sent to every new account after sign-up.",
      },
    ],
  },
];

export default release_official;
