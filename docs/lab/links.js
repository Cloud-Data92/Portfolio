import { icon } from "../icons.js";
// Permanent GitHub Pages technical index, also linked from the résumé.
export const portfolio = "https://cloud-data92.github.io/Portfolio/";
const author = "https://public.tableau.com/app/profile/matthew.cicco/viz/";
export const dashboards = {
  status: [
    "Delivery status check",
    "Deliverystatuscheck/Deliverystatus",
    "delivery-status-check",
  ],
  contribution: [
    "Contribution margin",
    "Contributionmargin_17986000727950/Contributionmargin",
    "contribution-margin",
  ],
  commerce: [
    "E-commerce performance",
    "E-commerceperformance_17985954725420/E-commerceperformance",
    "commerce-dashboard",
  ],
  delivery: [
    "Last-mile delivery",
    "Last-miledelivery/Last-miledelivery",
    "delivery-dashboard",
  ],
  map: [
    "Community heat map",
    "Last-miledelivery/Communityheatmap",
    "delivery-map",
  ],
};
export const dashboardURL = (id) => author + dashboards[id][1];
export const related = {
  webhook: ["status"],
  commerce: ["contribution", "commerce"],
  capacity: ["delivery", "map"],
};
export function dashboardLinks(key) {
  return (related[key] || [])
    .map(
      (id) =>
        `<a href="${dashboardURL(id)}" target="_blank" rel="noopener noreferrer">${icon("tableau", 18)} ${dashboards[id][0]}</a>`,
    )
    .join("");
}
