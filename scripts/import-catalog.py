"""Reproducible non-commercial sample. Source: Suraj Jha / Kaggle, CC BY-NC-SA 4.0.
Names, brands and historical prices are source data. Aisles/shelf positions are synthetic.
"""
import csv, io, zipfile, json, pathlib, sys, hashlib
source=pathlib.Path(sys.argv[1])
with zipfile.ZipFile(source) as z:
    rows=list(csv.DictReader(io.StringIO(z.read('BigBasket Products.csv').decode('utf-8-sig'))))
groups=[['Fresh Fruits'],['Fresh Vegetables'],['Dairy','Dairy & Cheese','Eggs'],['Breads & Buns','Cookies, Rusk & Khari'],['Frozen Veggies & Snacks','Ice Creams & Desserts'],['Fish & Seafood','Mutton & Lamb'],['Rice & Rice Products'],['Atta, Flours & Sooji'],['Dals & Pulses'],['Edible Oils & Ghee'],['Masalas & Spices'],['Salt, Sugar & Jaggery'],['Snacks & Namkeen'],['Biscuits & Cookies'],['Breakfast Cereals'],['Tea','Coffee'],['Fruit Juices & Drinks','Energy & Soft Drinks','Water'],['Noodle, Pasta, Vermicelli','Spreads, Sauces, Ketchup'],['Oral Care','Bath & Hand Wash'],['Hair Care','Skin Care'],['Diapers & Wipes','Baby Bath & Hygiene'],['Detergents & Dishwash','All Purpose Cleaners'],['Kitchen Accessories','Steel Utensils'],['Pet Food & Accessories']]
preferred=['amul','britannia','tata','aashirvaad','fortune','surf','colgate','maggi','nestle','nestlé','parle','dettol','bb royal','bb popular','fresho','himalaya','dove','pedigree','lays','kellogg','brooke bond']
products=[]
for i,subs in enumerate(groups):
    matches=[r for r in rows if r['sub_category'] in subs and r['product'].strip() and len(r['product'])<90 and r['sale_price'] and r['sale_price']!='nan']
    matches.sort(key=lambda r:(not any(b in r['brand'].lower() for b in preferred),len(r['product']),int(r['index'])))
    for j,r in enumerate(matches[:20]):
        products.append({'id':'bb-'+r['index'],'name':r['product'].strip(),'brand':r['brand'].strip(),'category':r['category'],'subcategory':r['sub_category'],'aisle':f'A{i+1:02}','shelf':f'{j%4+1:02}', 'referencePrice':float(r['sale_price']),'sourceIndex':int(r['index']),'source':'Kaggle / Suraj Jha','locationSource':'SmartKart synthetic demo map'})
out=pathlib.Path('lib/catalogue.json');out.write_text(json.dumps(products,ensure_ascii=False,separators=(',',':')))
pub=pathlib.Path('public/data');pub.mkdir(parents=True,exist_ok=True)
with (pub/'smartkart-demo-catalogue.csv').open('w',newline='') as f:
    writer=csv.DictWriter(f,fieldnames=list(products[0]));writer.writeheader();writer.writerows(products)
meta={'source':'https://www.kaggle.com/datasets/surajjha101/bigbasket-entire-product-list-28k-datapoints','author':'Suraj Jha','license':'CC BY-NC-SA 4.0','sourceRows':len(rows),'sampleRows':len(products),'downloaded':'2026-09-24','sourceSha256':hashlib.sha256(source.read_bytes()).hexdigest(),'transformations':['20 short-name products per demo department; prefer familiar Indian brands','Retain name, brand, category and historical sale_price','Assign synthetic aisle and shelf numbers; not source dataset fields','Remove descriptions and ratings'],'limits':'Non-commercial demo only. Historical prices, not current prices. No inventory claims. Replace with retailer-authorised catalogue before commercial rollout.'}
pathlib.Path('lib/catalogue-source.json').write_text(json.dumps(meta,indent=2))
print(json.dumps(meta))
