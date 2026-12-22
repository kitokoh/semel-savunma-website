import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { ShipmentPhotos } from "./ShipmentPhotos";

vi.mock("@/i18n/I18nProvider", () => ({
  localeTagOf: () => "fr-FR", useI18n: () => ({ locale: "fr", t: (key:string) => key }),
}));
const photo = { id:"1", title:"Colis 1", url:"/media/order-photo-one", contentType:"image/jpeg", kind:"transport", createdAt:new Date() };
test("order gallery displays only shipment images from private routes", () => {
  const html = renderToStaticMarkup(<ShipmentPhotos documents={[
    photo, {...photo,id:"2",url:"/app-storage/orders/older.jpg"},
    {...photo,id:"3",url:"https://external.invalid/a.jpg"},
    {...photo,id:"4",url:"/media/order-photo-not-a-photo",contentType:"application/pdf"},
  ]}/>);
  expect(html).toContain("Photos d’expédition");
  expect(html).toContain(photo.url);
  expect(html).toContain("/app-storage/orders/older.jpg");
  expect(html).not.toContain("external.invalid");
  expect(html).not.toContain("not-a-photo");
  expect(html.match(/<button/g)).toHaveLength(2);
});
test("no empty gallery for orders without a photo", () => {
  expect(renderToStaticMarkup(<ShipmentPhotos />)).toBe("");
});
