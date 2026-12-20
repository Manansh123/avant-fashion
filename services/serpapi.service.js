// Queries SerpApi (Google Shopping & Google Product) to compare prices, ratings, and reviews across Indian fashion stores.
// Retries missing stores with a slightly broader query to maximize platform matches.

const TARGET_SITES = [
    'amazon.in', 'flipkart.com', 'myntra.com', 'ajio.com',
    'nykaafashion.com', 'tatacliq.com', 'snapdeal.com', 'meesho.com'
];

const SITE_KEYWORDS = {
    'nykaafashion.com': ['nykaa'],
    'tatacliq.com': ['tatacliq', 'tata cliq'],
    'snapdeal.com': ['snapdeal'],
    'meesho.com': ['meesho']
};

function broadenQuery(q) {
    const words = q.trim().split(/\s+/);
    return words.length > 2 ? words.slice(1).join(' ') : q;
}

function matchSite(results, site) {
    const keywords = SITE_KEYWORDS[site] || [site.split('.')[0]];
    return results.find(r => {
        const src = (r.source || '').toLowerCase();
        return keywords.some(k => src.includes(k));
    }) || null;
}

async function fetchShoppingResults(q) {
    const url = `https://serpapi.com/search.json?engine=google_shopping&q=${encodeURIComponent(q)}&gl=in&hl=en&api_key=${process.env.SERPAPI_KEY}`;
    const sRes = await fetch(url, { signal: AbortSignal.timeout(15000) });
    const data = await sRes.json();
    if (data.error) throw new Error(data.error);
    return data.shopping_results || [];
}

async function fetchProductDetail(productId) {
    if (!productId) return null;
    try {
        const url = `https://serpapi.com/search.json?engine=google_product&product_id=${encodeURIComponent(productId)}&gl=in&hl=en&api_key=${process.env.SERPAPI_KEY}`;
        const pRes = await fetch(url, { signal: AbortSignal.timeout(8000) });
        const data = await pRes.json();
        if (data.error) return null;

        const pr = data.product_results || {};
        const snippets = (data.reviews_results?.reviews || [])
            .slice(0, 3)
            .map(rv => ({
                text: rv.snippet || rv.content || null,
                rating: rv.rating || null,
                source: rv.source || null
            }))
            .filter(s => s.text);

        const specs = pr.specifications || [];
        const materialSpec = specs.find(s => /material|fabric/i.test(s.title || ''));

        return {
            rating: pr.rating || null,
            reviews: pr.reviews || null,
            snippets,
            material: materialSpec?.value || null
        };
    } catch (err) {
        console.warn('⚠ Product detail fetch failed:', err.message);
        return null;
    }
}

async function compareProductsAcrossSites(query) {
    const firstPassResults = await fetchShoppingResults(query);

    let matched = TARGET_SITES.map(site => ({ site, found: matchSite(firstPassResults, site) }));
    const stillMissing = matched.filter(m => !m.found).map(m => m.site);

    if (stillMissing.length > 0) {
        const broader = broadenQuery(query);
        if (broader.toLowerCase() !== query.toLowerCase()) {
            try {
                const secondPassResults = await fetchShoppingResults(broader);
                const secondSources = [...new Set(secondPassResults.map(r => r.source).filter(Boolean))];
                console.log(`🔍 Broadened retry ("${broader}") ne ye sources diye:`, secondSources.join(', ') || 'none');
                matched = matched.map(m => {
                    if (m.found) return m;
                    const retryFound = matchSite(secondPassResults, m.site);
                    return retryFound ? { site: m.site, found: retryFound } : m;
                });
            } catch (retryErr) {
                console.warn('⚠ Broadened retry failed, keeping first-pass results:', retryErr.message);
            }
        }
    }

    const detailPromises = matched.map(m =>
        m.found ? fetchProductDetail(m.found.product_id) : Promise.resolve(null)
    );
    const details = await Promise.all(detailPromises);

    const results = matched.map(({ site, found }, i) => {
        if (!found) return { site, available: false };
        const detail = details[i];
        return {
            site,
            available: true,
            title: found.title,
            price: found.price || null,
            rating: found.rating || detail?.rating || null,
            reviews: found.reviews || detail?.reviews || null,
            snippets: detail?.snippets || [],
            thumbnail: found.thumbnail || null,
            link: found.product_link || found.link || null,
            delivery: found.delivery || null,
            badges: found.extensions || [],
            condition: found.second_hand_condition || null,
            material: detail?.material || null
        };
    });

    const uniqueSources = [...new Set(firstPassResults.map(r => r.source).filter(Boolean))];
    console.log(`🔍 SerpApi ne ye sources diye (query: "${query}"):`, uniqueSources.join(', ') || 'none');
    console.log(`✅ SerpApi shop-compare: ${results.filter(m => m.available).length}/${TARGET_SITES.length} platforms matched, ${results.filter(m => m.rating).length} have rating, ${results.reduce((a, r) => a + (r.snippets?.length || 0), 0)} review snippets total`);

    return results;
}

module.exports = { compareProductsAcrossSites };
