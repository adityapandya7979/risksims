import "@fontsource-variable/inter/index.css";
import "./style.css";
import Nav from "@/components/nav";
export const metadata = {
  title: "RiskSims — Monte Carlo Portfolio Risk Simulator",
  description: "Explore uncertainty. Quantify downside.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Nav />
        {children}
        <footer>
          For educational and informational use only. Simulations are
          hypothetical and do not predict future returns or constitute
          investment advice.
        </footer>
      </body>
    </html>
  );
}
