// Write the fictional store data behind the website's slot report to a CSV file.
import fs from "node:fs";
import { slotDay, truck, days } from "../docs/slots.js";
const [, , places, out] = process.argv;
const map = JSON.parse(fs.readFileSync("docs/slot-map.json"));
const at = JSON.parse(fs.readFileSync(places));
const rows = [
  "Date,Day,Market,ZIP group,State,Store,Longitude,Latitude,Truck,Booked,Slots,Hours used,Hours available,On time,Completed",
];
for (let day = 0; day < days.length; day++)
  for (const market of slotDay(map, day, 0))
    for (const group of market.groups)
      for (const store of group.stores)
        for (const type of ["Flatbed", "Box"]) {
          const t = truck(store, day, type);
          const [lon, lat] = at[store.id];
          rows.push(
            [
              `2025-12-0${day + 1}`, `Dec ${day + 1}`, market.name, "ZIP " + group.zip, group.state,
              "Store " + store.id, lon, lat, type, t.booked, t.slots,
              t.used.toFixed(3), t.hours.toFixed(3), t.onTime.toFixed(3), t.done,
            ].join(","),
          );
        }
fs.writeFileSync(out, rows.join("\n") + "\n");
console.log(rows.length - 1, "rows");
