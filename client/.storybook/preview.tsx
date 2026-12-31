import type { Preview } from "@storybook/react-vite";
import { I18nextProvider } from "react-i18next";
import i18n from "../src/locales/i18n";
import "../src/index.css";

const preview: Preview = {
  parameters: {
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
    viewport: {
      value: "desktop",
      isRotated: false,
    },
  },
  decorators: [
    (Story) => (
      <I18nextProvider i18n={i18n}>
        <Story />
      </I18nextProvider>
    ),
  ],
};

export default preview;
