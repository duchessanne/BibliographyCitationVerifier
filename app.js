import React, { useState } from 'react';
import { Search, Upload, Download, CheckCircle, XCircle, AlertCircle, ExternalLink } from 'lucide-react';

const BibliographyVerifier = () => {
  const [input, setInput] = useState('');
  const [citations, setCitations] = useState([]);
  const [processing, setProcessing] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(-1);

  const parseBibliography = (text) => {
    const lines = text.split('\n').filter(line => line.trim());
    const parsed = [];
    let currentCitation = '';

    lines.forEach(line => {
      const trimmed = line.trim();
      const startsNew = /^\d+\.|\[|\(|^[A-Z]/.test(trimmed);
      if (startsNew && currentCitation) {
        parsed.push(currentCitation.trim());
        currentCitation = trimmed;
      } else {
        currentCitation += (currentCitation ? ' ' : '') + trimmed;
      }
    });
    
    if (currentCitation) {
      parsed.push(currentCitation.trim());
    }
    
    return parsed.map((cit, idx) => ({
      id: idx,
      original: cit,
      results: null,
      status: 'pending'
    }));
  };

  const extractSearchTerms = (citation) => {
    const yearMatch = citation.match(/\b(19|20)\d{2}\b/);
    const doiMatch = citation.match(/10\.\d{4,}\/[^\s]+/);
    const isbnMatch = citation.match(/ISBN[:\s]*([\d-]+)/i);
    
    let cleaned = citation.replace(/^\d+\.\s*|\[[\d,\s]+\]\s*|\(\d{4}\)\s*/g, '');
    
    return {
      full: cleaned,
      year: yearMatch ? yearMatch[0] : null,
      doi: doiMatch ? doiMatch[0] : null,
      isbn: isbnMatch ? isbnMatch[1] : null
    };
  };

  const searchCitation = async (citation) => {
    const terms = extractSearchTerms(citation.original);
    const encodedQuery = encodeURIComponent(terms.full);
    
    const sources = [
      {
        name: 'Google Scholar',
        url: 'https://scholar.google.com/scholar?q=' + encodedQuery,
        type: 'search'
      },
      {
        name: 'Google Books',
        url: 'https://www.google.com/search?tbm=bks&q=' + encodedQuery,
        type: 'search'
      },
      {
        name: 'WorldCat',
        url: 'https://www.worldcat.org/search?q=' + encodedQuery,
        type: 'catalog'
      },
      {
        name: 'Internet Archive',
        url: 'https://archive.org/search.php?query=' + encodedQuery,
        type: 'archive'
      },
      {
        name: 'CrossRef',
        url: terms.doi 
          ? 'https://doi.org/' + terms.doi
          : 'https://search.crossref.org/?q=' + encodedQuery,
        type: 'doi'
      },
      {
        name: 'Google',
        url: 'https://www.google.com/search?q=' + encodedQuery,
        type: 'search'
      }
    ];

    if (terms.doi) {
      sources.unshift({
        name: 'DOI.org',
        url: 'https://doi.org/' + terms.doi,
        type: 'doi',
        priority: true
      });
    }

    if (terms.isbn) {
      sources.unshift({
        name: 'ISBN Search',
        url: 'https://isbnsearch.org/isbn/' + terms.isbn.replace(/-/g, ''),
        type: 'isbn',
        priority: true
      });
    }

    return {
      sources: sources,
      doi: terms.doi,
      isbn: terms.isbn,
      year: terms.year
    };
  };

  const processCitations = async () => {
    setProcessing(true);
    const parsedCitations = parseBibliography(input);
    setCitations(parsedCitations);

    for (let i = 0; i < parsedCitations.length; i++) {
      setCurrentIndex(i);
      const results = await searchCitation(parsedCitations[i]);
      
      setCitations(prev => prev.map((cit, idx) => 
        idx === i ? { ...cit, results: results, status: 'complete' } : cit
      ));
      
      await new Promise(resolve => setTimeout(resolve, 100));
    }

    setCurrentIndex(-1);
    setProcessing(false);
  };

  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => setInput(event.target.result);
      reader.readAsText(file);
    }
  };

  const exportResults = () => {
    const rows = ['Citation,DOI,ISBN,Sources\n'];
    citations.forEach(cit => {
      const doi = cit.results?.doi || '';
      const isbn = cit.results?.isbn || '';
      const sources = cit.results?.sources.map(s => s.url).join(' | ') || '';
      const cleanCitation = cit.original.replace(/"/g, '""');
      rows.push('"' + cleanCitation + '","' + doi + '","' + isbn + '","' + sources + '"\n');
    });
    
    const blob = new Blob(rows, { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'bibliography-verification.csv';
    a.click();
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-50 p-6">
      <div className="max-w-6xl mx-auto">
        <div className="bg-white rounded-lg shadow-lg p-8 mb-6">
          <h1 className="text-3xl font-bold text-gray-800 mb-2 flex items-center gap-2">
            <Search className="text-indigo-600" />
            Bibliography Citation Verifier
          </h1>
          <p className="text-gray-600 mb-6">
            Paste or upload a bibliography to verify citations across multiple sources
          </p>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Bibliography Text
              </label>
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Paste your bibliography here, with each citation on a new line or properly formatted..."
                className="w-full h-48 p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
              />
            </div>

            <div className="flex gap-3">
              <label className="flex-1 cursor-pointer">
                <div className="flex items-center justify-center gap-2 px-4 py-2 bg-gray-100 hover:bg-gray-200 rounded-lg border border-gray-300 transition">
                  <Upload size={18} />
                  <span className="text-sm font-medium">Upload File</span>
                </div>
                <input
                  type="file"
                  accept=".txt,.bib"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>

              <button
                onClick={processCitations}
                disabled={!input.trim() || processing}
                className="flex-1 flex items-center justify-center gap-2 px-6 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:bg-gray-300 disabled:cursor-not-allowed text-white rounded-lg font-medium transition"
              >
                <Search size={18} />
                {processing ? 'Processing...' : 'Verify Citations'}
              </button>

              {citations.length > 0 && (
                <button
                  onClick={exportResults}
                  className="flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg font-medium transition"
                >
                  <Download size={18} />
                  Export CSV
                </button>
              )}
            </div>
          </div>
        </div>

        {citations.length > 0 && (
          <div className="space-y-4">
            {citations.map((citation, idx) => (
              <div
                key={citation.id}
                className={'bg-white rounded-lg shadow p-6 transition-all ' + (currentIndex === idx ? 'ring-2 ring-indigo-500' : '')}
              >
                <div className="flex items-start gap-3 mb-3">
                  <div className="flex-shrink-0 w-8 h-8 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-700 font-semibold">
                    {idx + 1}
                  </div>
                  <div className="flex-1">
                    <p className="text-gray-800 text-sm leading-relaxed">
                      {citation.original}
                    </p>
                  </div>
                  <div className="flex-shrink-0">
                    {citation.status === 'complete' ? (
                      <CheckCircle className="text-green-500" size={20} />
                    ) : citation.status === 'pending' ? (
                      <AlertCircle className="text-gray-400" size={20} />
                    ) : null}
                  </div>
                </div>

                {citation.results && (
                  <div className="mt-4 space-y-3">
                    {(citation.results.doi || citation.results.isbn) && (
                      <div className="flex gap-4 text-sm">
                        {citation.results.doi && (
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-gray-600">DOI:</span>
                            <code className="bg-blue-50 px-2 py-1 rounded text-blue-700">
                              {citation.results.doi}
                            </code>
                          </div>
                        )}
                        {citation.results.isbn && (
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-gray-600">ISBN:</span>
                            <code className="bg-green-50 px-2 py-1 rounded text-green-700">
                              {citation.results.isbn}
                            </code>
                          </div>
                        )}
                      </div>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                      {citation.results.sources.map((source, sIdx) => (
                        <a
                          key={sIdx}
                          href={source.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={'flex items-center justify-between gap-2 p-3 rounded-lg border transition hover:shadow-md ' + (source.priority ? 'border-indigo-300 bg-indigo-50 hover:bg-indigo-100' : 'border-gray-200 bg-gray-50 hover:bg-gray-100')}
                        >
                          <span className={'text-sm font-medium ' + (source.priority ? 'text-indigo-700' : 'text-gray-700')}>
                            {source.name}
                          </span>
                          <ExternalLink size={16} className={source.priority ? 'text-indigo-600' : 'text-gray-400'} />
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {citations.length === 0 && !processing && (
          <div className="bg-white rounded-lg shadow-lg p-12 text-center">
            <Search className="mx-auto text-gray-300 mb-4" size={48} />
            <p className="text-gray-500">
              Paste or upload a bibliography to get started
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export default BibliographyVerifier;
