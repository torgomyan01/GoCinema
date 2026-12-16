'use client';

import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Film,
  Plus,
  Edit,
  Archive,
  ArchiveRestore,
  X,
  Calendar,
  Clock,
  Image as ImageIcon,
  Search,
  ArrowLeft,
  Play,
  Clapperboard,
  Ticket as TicketIcon,
  Building2,
  FileText,
  Mail,
  Banknote,
  Download,
  Upload,
} from 'lucide-react';
import Link from 'next/link';
import SmartImage from '@/components/ui/smart-image';
import { Autocomplete, AutocompleteItem } from '@heroui/react';
import AdminLayout from './admin-layout';
import FileUpload from './file-upload';
import DocumentUpload from './document-upload';
import MovieTicketsModal from './movie-tickets-modal';
import MovieRoyaltyTransfersModal from './movie-royalty-transfers-modal';
import {
  getMovies,
  createMovie,
  updateMovie,
  archiveMovie,
  restoreMovie,
  getProducerUsers,
  getMovieCompanies,
} from '@/app/actions/movies';
import { AGE_RATING_OPTIONS, ageRatingClasses } from '@/lib/age-rating';
import { sendProducerWeeklyReportEmail } from '@/app/actions/producer-weekly-reports';
import { getYerevanCalendarWeek } from '@/lib/format';
import {
  PRODUCER_REPORT_FREQUENCIES,
  PRODUCER_REPORT_FREQUENCY_LABELS,
  type ProducerReportFrequency,
} from '@/lib/producer-report-frequency';
import {
  downloadMovieJsonExample,
  parseMovieJsonImport,
} from '@/lib/movie-json-import';

interface ProducerUser {
  id: number;
  name: string | null;
  phone: string | null;
  email?: string | null;
}

interface MovieCompany {
  id: number;
  name: string;
  tin: string;
  isActive?: boolean;
}

const emptyForm = () => ({
  title: '',
  slug: '',
  image: '',
  duration: '',
  ageRating: '',
  genre: '',
  releaseDate: '',
  description: '',
  trailerUrl: '',
  producerIds: [] as number[],
  companyIds: [] as number[],
  contractUrl: '',
  contractName: '',
  reportFrequency: 'weekly' as string,
});

interface AdminMoviesClientProps {
  user: {
    id: string;
    name?: string | null;
    email?: string | null;
    phone?: string | null;
    role: string;
  };
}

interface Movie {
  id: number;
  title: string;
  slug?: string | null;
  image?: string | null;
  duration: number;
  ageRating?: string | null;
  genre: string;
  releaseDate: Date | string;
  description?: string | null;
  trailerUrl?: string | null;
  contractUrl?: string | null;
  contractName?: string | null;
  isActive?: boolean;
  reportFrequency?: string | null;
  producers?: ProducerUser[];
  companies?: MovieCompany[];
  createdAt?: Date;
  updatedAt?: Date;
}

export default function AdminMoviesClient({ user }: AdminMoviesClientProps) {
  const [movies, setMovies] = useState<Movie[]>([]);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [selectedMovie, setSelectedMovie] = useState<Movie | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'active' | 'archived'>('active');
  const [isLoading, setIsLoading] = useState(true);
  const [testMovie, setTestMovie] = useState<Movie | null>(null);
  const [testEmail, setTestEmail] = useState('');
  const [testFrom, setTestFrom] = useState('');
  const [testTo, setTestTo] = useState('');
  const [sendingTest, setSendingTest] = useState(false);

  // Available genres
  const genres = [
    'Ֆանտաստիկա',
    'Դրամա',
    'Կատակերգություն',
    'Մարտաֆիլմ',
    'Թրիլեր',
    'Հոգեբանական թրիլեր',
    'Սարսափ',
    'Ռոմանտիկ',
    'Արկածային',
    'Պատմական',
    'Գիտական',
    'Անիմացիա',
    'Վավերագրական',
    'Մյուզիքլ',
    'Արևմտյան',
    'Քրեական',
  ];

  const [producerUsers, setProducerUsers] = useState<ProducerUser[]>([]);
  const [movieCompanies, setMovieCompanies] = useState<MovieCompany[]>([]);
  const [ticketsMovie, setTicketsMovie] = useState<Movie | null>(null);
  const [transfersMovie, setTransfersMovie] = useState<Movie | null>(null);
  const [showTicketsButton, setShowTicketsButton] = useState(false);

  // Ctrl+Shift+6՝ «Ցուցադրություններ և տոմսեր» կոճակի ցուցադրում/թաքցում
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.shiftKey && (e.key === '6' || e.code === 'Digit6')) {
        e.preventDefault();
        setShowTicketsButton((prev) => !prev);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Form state
  const [formData, setFormData] = useState(emptyForm());
  const [jsonImportError, setJsonImportError] = useState<string | null>(null);
  const [jsonImportOk, setJsonImportOk] = useState<string | null>(null);
  const jsonFileInputRef = useRef<HTMLInputElement>(null);

  const applyMovieJson = async (file: File) => {
    setJsonImportError(null);
    setJsonImportOk(null);
    try {
      const text = await file.text();
      let parsed: unknown;
      try {
        parsed = JSON.parse(text);
      } catch {
        setJsonImportError('Ֆայլը վավեր JSON չէ');
        return;
      }
      const result = parseMovieJsonImport(parsed);
      if (!result.success || !result.data) {
        setJsonImportError(result.error || 'JSON-ը չհաջողվեց կարդալ');
        return;
      }
      setFormData((prev) => ({
        ...prev,
        ...result.data,
        // Նկար, ընկերություն, արտադրող և պայմանագիր չենք փոխում
        image: prev.image,
        producerIds: prev.producerIds,
        companyIds: prev.companyIds,
        contractUrl: prev.contractUrl,
        contractName: prev.contractName,
      }));
      const filled = Object.keys(result.data).length;
      setJsonImportOk(`Լրացվեց ${filled} դաշտ JSON-ից`);
    } catch (error) {
      console.error(error);
      setJsonImportError('JSON ֆայլը կարդալիս սխալ է տեղի ունեցել');
    } finally {
      if (jsonFileInputRef.current) {
        jsonFileInputRef.current.value = '';
      }
    }
  };

  // Load movies from database
  useEffect(() => {
    const loadMovies = async () => {
      setIsLoading(true);
      try {
        const result = await getMovies();
        if (result.success && result.movies) {
          setMovies(result.movies);
        } else {
          console.error('Failed to load movies:', result.error);
        }
      } catch (error) {
        console.error('Error loading movies:', error);
      } finally {
        setIsLoading(false);
      }
    };

    loadMovies();

    const loadProducers = async () => {
      try {
        const result = await getProducerUsers();
        if (result.success && result.users) {
          setProducerUsers(result.users as ProducerUser[]);
        }
      } catch (error) {
        console.error('Error loading producers:', error);
      }
    };
    loadProducers();

    const loadCompanies = async () => {
      try {
        const result = await getMovieCompanies();
        if (result.success && result.companies) {
          setMovieCompanies(result.companies);
        }
      } catch (error) {
        console.error('Error loading companies:', error);
      }
    };
    loadCompanies();
  }, []);

  const filteredMovies = movies.filter((movie) => {
    const matchesSearch = movie.title
      .toLowerCase()
      .includes(searchQuery.toLowerCase());
    const isArchived = movie.isActive === false;
    if (viewMode === 'archived') return matchesSearch && isArchived;
    return matchesSearch && !isArchived;
  });

  const activeCount = movies.filter((m) => m.isActive !== false).length;
  const archivedCount = movies.filter((m) => m.isActive === false).length;

  const handleArchiveMovie = async (id: number) => {
    if (
      !confirm(
        'Արխիվացնե՞լ այս ֆիլմը։\n\nԿայքում այլևս չի երևա, բայց տոմսերի և վճարումների պատմությունը կպահպանվի։'
      )
    ) {
      return;
    }
    try {
      const result = await archiveMovie(id);
      if (result.success) {
        setMovies(
          movies.map((m) => (m.id === id ? { ...m, isActive: false } : m))
        );
      } else {
        alert(result.error || 'Ֆիլմ արխիվացնելիս սխալ է տեղի ունեցել');
      }
    } catch (error) {
      console.error('Error archiving movie:', error);
      alert('Ֆիլմ արխիվացնելիս սխալ է տեղի ունեցել');
    }
  };

  const handleRestoreMovie = async (id: number) => {
    if (!confirm('Վերականգնե՞լ այս ֆիլմը կայքում ցուցադրելու համար։')) {
      return;
    }
    try {
      const result = await restoreMovie(id);
      if (result.success) {
        setMovies(
          movies.map((m) => (m.id === id ? { ...m, isActive: true } : m))
        );
      } else {
        alert(result.error || 'Ֆիլմ վերականգնելիս սխալ է տեղի ունեցել');
      }
    } catch (error) {
      console.error('Error restoring movie:', error);
      alert('Ֆիլմ վերականգնելիս սխալ է տեղի ունեցել');
    }
  };

  const handleAddMovie = () => {
    setFormData(emptyForm());
    setJsonImportError(null);
    setJsonImportOk(null);
    setIsAddModalOpen(true);
  };

  const handleEditMovie = (movie: Movie) => {
    setSelectedMovie(movie);
    setJsonImportError(null);
    setJsonImportOk(null);
    setFormData({
      title: movie.title,
      slug: movie.slug || '',
      image: movie.image || '',
      duration: movie.duration.toString(),
      ageRating: movie.ageRating || '',
      genre: movie.genre,
      releaseDate: new Date(movie.releaseDate).toISOString().split('T')[0],
      description: movie.description || '',
      trailerUrl: movie.trailerUrl || '',
      producerIds: (movie.producers ?? []).map((p) => p.id),
      companyIds: (movie.companies ?? []).map((c) => c.id),
      contractUrl: movie.contractUrl || '',
      contractName: movie.contractName || '',
      reportFrequency: movie.reportFrequency || 'weekly',
    });
    setIsEditModalOpen(true);
  };

  const openTestReport = (movie: Movie) => {
    const saved =
      typeof window !== 'undefined'
        ? localStorage.getItem('gocinema-test-report-email')
        : '';
    const week = getYerevanCalendarWeek(new Date(), 'current');
    setTestEmail(saved || user.email || '');
    setTestFrom(week.startKey);
    setTestTo(week.endKey);
    setTestMovie(movie);
  };

  const applyTestPeriod = (which: 'current' | 'previous') => {
    const week = getYerevanCalendarWeek(new Date(), which);
    setTestFrom(week.startKey);
    setTestTo(week.endKey);
  };

  const handleSendTestReport = async () => {
    if (!testMovie) return;
    const email = testEmail.trim();
    if (!email) {
      alert('Գրիր email-ը');
      return;
    }
    if (!testFrom || !testTo) {
      alert('Նշիր ժամանակահատվածը');
      return;
    }
    if (testTo < testFrom) {
      alert('Ավարտի ամսաթիվը չի կարող սկզբից շուտ լինել');
      return;
    }
    setSendingTest(true);
    try {
      localStorage.setItem('gocinema-test-report-email', email);
      const res = await sendProducerWeeklyReportEmail({
        movieId: testMovie.id,
        testTo: email,
        from: testFrom,
        to: testTo,
      });
      const failed = res.results.find((row) => row.status === 'failed');
      if (!res.success || failed) {
        alert(
          failed?.reason ||
            res.error ||
            'Չհաջողվեց ուղարկել թեստային հաշվետվությունը'
        );
        return;
      }
      alert(
        `Թեստային հաշվետվությունը ուղարկվեց ${email}-ին (${res.weekLabel})`
      );
      setTestMovie(null);
    } catch (error) {
      console.error(error);
      alert('Թեստային հաշվետվություն ուղարկելիս սխալ է տեղի ունեցել');
    } finally {
      setSendingTest(false);
    }
  };

  const toggleProducer = (producerId: number) => {
    setFormData((prev) => ({
      ...prev,
      producerIds: prev.producerIds.includes(producerId)
        ? prev.producerIds.filter((id) => id !== producerId)
        : [...prev.producerIds, producerId],
    }));
  };

  const toggleCompany = (companyId: number) => {
    setFormData((prev) => ({
      ...prev,
      companyIds: prev.companyIds.includes(companyId)
        ? prev.companyIds.filter((id) => id !== companyId)
        : [...prev.companyIds, companyId],
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      if (isAddModalOpen) {
        const result = await createMovie({
          title: formData.title,
          slug: formData.slug || undefined,
          image: formData.image || null,
          duration: parseInt(formData.duration),
          ageRating: formData.ageRating || null,
          genre: formData.genre,
          releaseDate: new Date(formData.releaseDate),
          description: formData.description || null,
          trailerUrl: formData.trailerUrl || null,
          isActive: true,
          producerIds: formData.producerIds,
          companyIds: formData.companyIds,
          contractUrl: formData.contractUrl || null,
          contractName: formData.contractName || null,
          reportFrequency: formData.reportFrequency || 'weekly',
        });

        if (result.success && result.movie) {
          setMovies([...movies, result.movie as Movie]);
          setIsAddModalOpen(false);
        } else {
          alert(result.error || 'Ֆիլմ ավելացնելիս սխալ է տեղի ունեցել');
        }
      } else if (isEditModalOpen && selectedMovie) {
        const result = await updateMovie({
          id: selectedMovie.id,
          title: formData.title,
          slug: formData.slug || undefined,
          image: formData.image || null,
          duration: parseInt(formData.duration),
          ageRating: formData.ageRating || null,
          genre: formData.genre,
          releaseDate: new Date(formData.releaseDate),
          description: formData.description || null,
          trailerUrl: formData.trailerUrl || null,
          producerIds: formData.producerIds,
          companyIds: formData.companyIds,
          contractUrl: formData.contractUrl || null,
          contractName: formData.contractName || null,
          reportFrequency: formData.reportFrequency || 'weekly',
        });

        if (result.success && result.movie) {
          setMovies(
            movies.map((m) =>
              m.id === selectedMovie.id ? (result.movie as Movie) : m
            )
          );
          setIsEditModalOpen(false);
          setSelectedMovie(null);
        } else {
          alert(result.error || 'Ֆիլմ թարմացնելիս սխալ է տեղի ունեցել');
        }
      }
    } catch (error) {
      console.error('Error saving movie:', error);
      alert('Ֆիլմ պահպանելիս սխալ է տեղի ունեցել');
    } finally {
      setIsLoading(false);

      // Reset form
      setFormData(emptyForm());
    }
  };

  const formatDate = (date: Date | string) => {
    const d = typeof date === 'string' ? new Date(date) : date;
    return d.toLocaleDateString('hy-AM', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  const formatDuration = (minutes: number) => {
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return `${hours}ժ ${mins}ր`;
  };

  return (
    <AdminLayout user={user}>
      <div className="flex-1 overflow-y-auto">
        {/* Header */}
        <div className="bg-white shadow-sm border-b border-gray-200 px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Link
                href="/admin"
                className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <ArrowLeft className="w-5 h-5 text-gray-600" />
              </Link>
              <div>
                <h1 className="text-2xl font-bold text-gray-900">Ֆիլմեր</h1>
                <p className="text-sm text-gray-600">Կառավարել ֆիլմերը</p>
              </div>
            </div>
            <button
              onClick={handleAddMovie}
              className="px-4 py-2 bg-gradient-to-r from-purple-600 to-pink-600 text-white rounded-lg font-medium hover:from-purple-700 hover:to-pink-700 transition-all flex items-center gap-2"
            >
              <Plus className="w-5 h-5" />
              Ավելացնել ֆիլմ
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="p-6">
          {/* View toggle + Search */}
          <div className="mb-6 space-y-4">
            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-white shadow-sm border border-gray-200">
              <button
                type="button"
                onClick={() => setViewMode('active')}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                  viewMode === 'active'
                    ? 'bg-purple-600 text-white'
                    : 'text-gray-600 hover:bg-gray-50'
                }`}
              >
                Ակտիվ ({activeCount})
              </button>
              <button
                type="button"
                onClick={() => setViewMode('archived')}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                  viewMode === 'archived'
                    ? 'bg-purple-600 text-white'
                    : 'text-gray-600 hover:bg-gray-50'
                }`}
              >
                Արխիվ ({archivedCount})
              </button>
            </div>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
              <input
                type="text"
                placeholder="Փնտրել ֆիլմ..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent"
              />
            </div>
          </div>

          {/* Movies Grid */}
          {isLoading ? (
            <div className="text-center py-12">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600 mx-auto mb-4"></div>
              <p className="text-gray-600">Բեռնվում է...</p>
            </div>
          ) : filteredMovies.length === 0 ? (
            <div className="text-center py-12">
              <Film className="w-16 h-16 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-600 text-lg mb-2">
                {searchQuery
                  ? 'Ֆիլմ չի գտնվել'
                  : viewMode === 'archived'
                    ? 'Արխիվացված ֆիլմեր չկան'
                    : 'Ակտիվ ֆիլմեր չկան'}
              </p>
              {!searchQuery && viewMode === 'active' && (
                <button
                  onClick={handleAddMovie}
                  className="text-purple-600 hover:text-purple-700 font-medium"
                >
                  Ավելացնել առաջին ֆիլմը
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredMovies.map((movie, index) => (
                <motion.div
                  key={movie.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.1 }}
                  className={`bg-white rounded-xl shadow-lg overflow-hidden hover:shadow-xl transition-shadow ${
                    movie.isActive === false ? 'opacity-80' : ''
                  }`}
                >
                  {/* Movie Image */}
                  <div className="relative w-full h-64 bg-gray-200">
                    {movie.isActive === false && (
                      <span className="absolute top-3 left-3 z-10 px-2 py-1 rounded-full text-xs font-semibold bg-gray-900/80 text-white">
                        Արխիվ
                      </span>
                    )}
                    <SmartImage
                      src={
                        movie.image ||
                        'https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=800'
                      }
                      alt={movie.title}
                      fill
                      variant="poster"
                      className="object-cover"
                      sizes="(max-width: 640px) 100vw, 320px"
                    />
                  </div>

                  {/* Movie Info */}
                  <div className="p-4">
                    <h3 className="text-lg font-bold text-gray-900 mb-2">
                      {movie.title}
                    </h3>
                    <div className="space-y-2 mb-4">
                      <div className="flex items-center gap-2 text-sm text-gray-600">
                        <Calendar className="w-4 h-4" />
                        <span>{formatDate(movie.releaseDate)}</span>
                      </div>
                      <div className="flex items-center gap-2 text-sm text-gray-600">
                        <Clock className="w-4 h-4" />
                        <span>{formatDuration(movie.duration)}</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-sm">
                        <span className="px-2 py-1 bg-purple-100 text-purple-700 rounded-full text-xs">
                          {movie.genre}
                        </span>
                        {movie.ageRating && (
                          <span
                            className={`px-2 py-1 rounded-full text-xs font-bold ${ageRatingClasses(
                              movie.ageRating
                            )}`}
                          >
                            {movie.ageRating}
                          </span>
                        )}
                      </div>
                      {(movie.companies?.length ?? 0) > 0 && (
                        <div className="flex items-start gap-2 text-sm text-gray-600">
                          <Building2 className="mt-0.5 h-4 w-4 shrink-0" />
                          <span>
                            {movie.companies!.map((c) => c.name).join(', ')}
                          </span>
                        </div>
                      )}
                      {movie.contractUrl && (
                        <a
                          href={movie.contractUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-2 text-sm text-purple-700 hover:underline"
                        >
                          <FileText className="h-4 w-4" />
                          {movie.contractName || 'Պայմանագիր'}
                        </a>
                      )}
                    </div>

                    {/* Actions */}
                    <div className="flex flex-col gap-2 pt-4 border-t border-gray-200">
                      {showTicketsButton && (
                        <button
                          type="button"
                          onClick={() => setTicketsMovie(movie)}
                          className="w-full px-3 py-2 bg-purple-50 text-purple-600 rounded-lg font-medium hover:bg-purple-100 transition-colors flex items-center justify-center gap-2"
                        >
                          <TicketIcon className="w-4 h-4" />
                          Ցուցադրություններ և տոմսեր
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openTestReport(movie)}
                        className="w-full px-3 py-2 bg-slate-50 text-slate-700 rounded-lg font-medium hover:bg-slate-100 transition-colors flex items-center justify-center gap-2"
                      >
                        <Mail className="w-4 h-4" />
                        Թեստային հաշվետվություն
                      </button>
                      <button
                        type="button"
                        onClick={() => setTransfersMovie(movie)}
                        className="w-full px-3 py-2 bg-emerald-50 text-emerald-700 rounded-lg font-medium hover:bg-emerald-100 transition-colors flex items-center justify-center gap-2"
                      >
                        <Banknote className="w-4 h-4" />
                        Փոխանցումներ
                      </button>
                      {movie.trailerUrl && (
                        <a
                          href={movie.trailerUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="w-full px-3 py-2 bg-red-50 text-red-600 rounded-lg font-medium hover:bg-red-100 transition-colors flex items-center justify-center gap-2"
                        >
                          <Play className="w-4 h-4" />
                          Դիտել Trailer
                        </a>
                      )}
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleEditMovie(movie)}
                          className="flex-1 px-3 py-2 bg-blue-50 text-blue-600 rounded-lg font-medium hover:bg-blue-100 transition-colors flex items-center justify-center gap-2"
                        >
                          <Edit className="w-4 h-4" />
                          Խմբագրել
                        </button>
                        {viewMode === 'active' ? (
                          <button
                            type="button"
                            onClick={() => handleArchiveMovie(movie.id)}
                            title="Արխիվացնել"
                            className="px-3 py-2 bg-amber-50 text-amber-700 rounded-lg font-medium hover:bg-amber-100 transition-colors flex items-center justify-center gap-2"
                          >
                            <Archive className="w-4 h-4" />
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleRestoreMovie(movie.id)}
                            title="Վերականգնել"
                            className="px-3 py-2 bg-emerald-50 text-emerald-700 rounded-lg font-medium hover:bg-emerald-100 transition-colors flex items-center justify-center gap-2"
                          >
                            <ArchiveRestore className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </div>

        {/* Add/Edit Modal */}
        <AnimatePresence>
          {(isAddModalOpen || isEditModalOpen) && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
              onClick={() => {
                setIsAddModalOpen(false);
                setIsEditModalOpen(false);
                setSelectedMovie(null);
              }}
            >
              <motion.div
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.9, opacity: 0 }}
                onClick={(e) => e.stopPropagation()}
                className="bg-white rounded-xl shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto"
              >
                <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
                  <h2 className="text-xl font-bold text-gray-900">
                    {isAddModalOpen ? 'Ավելացնել նոր ֆիլմ' : 'Խմբագրել ֆիլմ'}
                  </h2>
                  <button
                    onClick={() => {
                      setIsAddModalOpen(false);
                      setIsEditModalOpen(false);
                      setSelectedMovie(null);
                    }}
                    className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
                  >
                    <X className="w-5 h-5 text-gray-600" />
                  </button>
                </div>

                <form onSubmit={handleSubmit} className="p-6 space-y-4">
                  <div className="rounded-xl border border-violet-100 bg-violet-50/60 p-4">
                    <div className="mb-2 flex items-center gap-2 text-sm font-medium text-gray-800">
                      <FileText className="h-4 w-4 text-violet-600" />
                      Լրացնել JSON-ով
                    </div>
                    <p className="mb-3 text-xs text-gray-500">
                      Ներբեռնիր օրինակը, լրացրու և վերբեռնիր։ Լրացվում են
                      բոլոր դաշտերը՝ բացի նկարից, ընկերություններից,
                      ֆիլմարտադրողներից և պայմանագրից։ Նկարագրությունը՝ մոտ
                      300–350 նիշ։
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setJsonImportError(null);
                          setJsonImportOk(null);
                          downloadMovieJsonExample();
                        }}
                        className="inline-flex items-center gap-2 rounded-lg border border-violet-200 bg-white px-3 py-2 text-sm font-medium text-violet-700 hover:bg-violet-50"
                      >
                        <Download className="h-4 w-4" />
                        Օրինակ JSON
                      </button>
                      <button
                        type="button"
                        onClick={() => jsonFileInputRef.current?.click()}
                        className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-3 py-2 text-sm font-semibold text-white hover:bg-violet-500"
                      >
                        <Upload className="h-4 w-4" />
                        Վերբեռնել JSON
                      </button>
                      <input
                        ref={jsonFileInputRef}
                        type="file"
                        accept="application/json,.json"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) void applyMovieJson(file);
                        }}
                      />
                    </div>
                    {jsonImportError && (
                      <p className="mt-2 text-xs font-medium text-red-600">
                        {jsonImportError}
                      </p>
                    )}
                    {jsonImportOk && (
                      <p className="mt-2 text-xs font-medium text-emerald-700">
                        {jsonImportOk}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Անվանում <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={formData.title}
                      onChange={(e) =>
                        setFormData({ ...formData, title: e.target.value })
                      }
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                      placeholder="Ֆիլմի անվանում"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Slug
                    </label>
                    <input
                      type="text"
                      value={formData.slug}
                      onChange={(e) =>
                        setFormData({ ...formData, slug: e.target.value })
                      }
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                      placeholder="auto-generated"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Տևողություն (րոպե) <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="number"
                      required
                      min="1"
                      value={formData.duration}
                      onChange={(e) =>
                        setFormData({ ...formData, duration: e.target.value })
                      }
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Տարիքային սահմանափակում
                    </label>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setFormData({ ...formData, ageRating: '' })
                        }
                        className={`px-3 py-2 rounded-lg text-sm font-semibold border transition-colors ${
                          formData.ageRating === ''
                            ? 'border-purple-500 bg-purple-50 text-purple-700'
                            : 'border-gray-300 text-gray-600 hover:bg-gray-50'
                        }`}
                      >
                        Նշված չէ
                      </button>
                      {AGE_RATING_OPTIONS.map((option) => {
                        const active = formData.ageRating === option.value;
                        return (
                          <button
                            key={option.value}
                            type="button"
                            onClick={() =>
                              setFormData({
                                ...formData,
                                ageRating: option.value,
                              })
                            }
                            title={option.description}
                            className={`px-3 py-2 rounded-lg text-sm font-bold border transition-all ${
                              active
                                ? `${ageRatingClasses(option.value)} border-transparent ring-2 ring-offset-1 ring-purple-300`
                                : 'border-gray-300 text-gray-600 hover:bg-gray-50'
                            }`}
                          >
                            {option.label}
                          </button>
                        );
                      })}
                    </div>
                    {formData.ageRating && (
                      <p className="mt-1.5 text-xs text-gray-500">
                        {
                          AGE_RATING_OPTIONS.find(
                            (o) => o.value === formData.ageRating
                          )?.description
                        }
                      </p>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Ժանր <span className="text-red-500">*</span>
                      </label>
                      <Autocomplete
                        placeholder="Ընտրեք կամ մուտքագրեք ժանր"
                        selectedKey={formData.genre || null}
                        onSelectionChange={(key) =>
                          setFormData({
                            ...formData,
                            genre: key ? (key as string) : '',
                          })
                        }
                        allowsCustomValue
                        defaultItems={genres.map((genre) => ({
                          key: genre,
                          label: genre,
                        }))}
                        classNames={{
                          base: 'w-full',
                        }}
                        startContent={
                          <Film className="w-4 h-4 text-gray-400" />
                        }
                        isRequired
                        inputValue={formData.genre}
                        onInputChange={(value) =>
                          setFormData({ ...formData, genre: value })
                        }
                      >
                        {(genre) => (
                          <AutocompleteItem
                            key={genre.key}
                            textValue={genre.label}
                          >
                            {genre.label}
                          </AutocompleteItem>
                        )}
                      </Autocomplete>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Թողարկման ամսաթիվ{' '}
                        <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="date"
                        required
                        value={formData.releaseDate}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            releaseDate: e.target.value,
                          })
                        }
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                      />
                    </div>
                  </div>

                  <FileUpload
                    value={formData.image}
                    onChange={(url) => setFormData({ ...formData, image: url })}
                    label="Նկար"
                  />

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      YouTube Trailer URL
                    </label>
                    <input
                      type="url"
                      value={formData.trailerUrl}
                      onChange={(e) =>
                        setFormData({ ...formData, trailerUrl: e.target.value })
                      }
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                      placeholder="https://www.youtube.com/watch?v=..."
                    />
                    <p className="mt-1 text-xs text-gray-500">
                      Մուտքագրեք YouTube trailer-ի հղումը
                    </p>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Նկարագրություն
                    </label>
                    <textarea
                      rows={4}
                      value={formData.description}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          description: e.target.value,
                        })
                      }
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                      placeholder="Ֆիլմի նկարագրություն (մոտ 300–350 նիշ)"
                    />
                    <p className="mt-1 text-xs text-gray-500">
                      Խորհուրդ է տրվում 300–350 նիշ · հիմա{' '}
                      {formData.description.length}
                    </p>
                  </div>

                  <div>
                    <label className="flex items-center gap-2 text-sm font-medium text-gray-700 mb-2">
                      <Building2 className="w-4 h-4 text-purple-500" />
                      Ընկերություններ
                    </label>
                    {movieCompanies.length === 0 ? (
                      <p className="text-xs text-gray-500 rounded-lg border border-dashed border-gray-300 px-4 py-3">
                        Գործընկեր ընկերություններ չկան։ Նախ ավելացրու{' '}
                        <Link
                          href="/admin/companies"
                          className="font-semibold text-purple-600 hover:underline"
                        >
                          Ընկերություններ
                        </Link>{' '}
                        բաժնում, ապա կցիր ֆիլմին։
                      </p>
                    ) : (
                      <div className="max-h-44 overflow-y-auto rounded-lg border border-gray-200 divide-y divide-gray-100">
                        {movieCompanies.map((company) => {
                          const checked = formData.companyIds.includes(
                            company.id
                          );
                          return (
                            <label
                              key={company.id}
                              className={`flex items-center gap-3 px-4 py-2.5 cursor-pointer transition-colors ${
                                checked ? 'bg-purple-50' : 'hover:bg-gray-50'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleCompany(company.id)}
                                className="w-4 h-4 text-purple-600 border-gray-300 rounded focus:ring-purple-500"
                              />
                              <span className="flex-1 text-sm text-gray-800">
                                {company.name}
                                <span className="text-gray-400">
                                  {' '}
                                  · ՀՎՀՀ {company.tin}
                                </span>
                                {company.isActive === false && (
                                  <span className="ml-2 text-xs text-gray-400">
                                    (անջատված)
                                  </span>
                                )}
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    )}
                    <p className="mt-1 text-xs text-gray-500">
                      Կարող ես կցել մեկ կամ մի քանի գործընկեր ընկերություն։
                    </p>
                  </div>

                  <DocumentUpload
                    url={formData.contractUrl}
                    fileName={formData.contractName}
                    onChange={({ url, fileName }) =>
                      setFormData({
                        ...formData,
                        contractUrl: url,
                        contractName: fileName,
                      })
                    }
                    label="Ֆիլմի պայմանագիր"
                  />

                  <div>
                    <label className="flex items-center gap-2 text-sm font-medium text-gray-700 mb-2">
                      <Clapperboard className="w-4 h-4 text-purple-500" />
                      Ֆիլմարտադրողներ
                    </label>
                    {producerUsers.length === 0 ? (
                      <p className="text-xs text-gray-500 rounded-lg border border-dashed border-gray-300 px-4 py-3">
                        Ֆիլմարտադրող օգտատերեր չկան։ Օգտատերերի բաժնից որևէ
                        օգտատիրոջ տվեք «Ֆիլմարտադրող» դերը, ապա այստեղ
                        կկարողանաք կցել ֆիլմին։
                      </p>
                    ) : (
                      <div className="max-h-44 overflow-y-auto rounded-lg border border-gray-200 divide-y divide-gray-100">
                        {producerUsers.map((producer) => {
                          const checked = formData.producerIds.includes(
                            producer.id
                          );
                          return (
                            <label
                              key={producer.id}
                              className={`flex items-center gap-3 px-4 py-2.5 cursor-pointer transition-colors ${
                                checked ? 'bg-purple-50' : 'hover:bg-gray-50'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleProducer(producer.id)}
                                className="w-4 h-4 text-purple-600 border-gray-300 rounded focus:ring-purple-500"
                              />
                              <span className="flex-1 text-sm text-gray-800">
                                {producer.name || 'Անանուն'}
                                {producer.phone && (
                                  <span className="text-gray-400">
                                    {' '}
                                    · {producer.phone}
                                  </span>
                                )}
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    )}
                    <p className="mt-1 text-xs text-gray-500">
                      Կցված արտադրողները կտեսնեն այս ֆիլմի հաշվետվությունը իրենց
                      «Իմ ֆիլմերը» բաժնում։
                    </p>
                  </div>

                  <div className="rounded-xl border border-sky-100 bg-sky-50/50 p-4">
                    <label className="mb-2 flex items-center gap-2 text-sm font-medium text-gray-700">
                      <Mail className="h-4 w-4 text-sky-600" />
                      Հաշվետվության հաճախություն
                    </label>
                    <select
                      value={formData.reportFrequency}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          reportFrequency: e.target.value,
                        })
                      }
                      className="w-full rounded-lg border border-sky-200 bg-white px-4 py-2.5 text-sm text-gray-900 outline-none ring-sky-300 focus:ring-2"
                    >
                      {PRODUCER_REPORT_FREQUENCIES.map((freq) => (
                        <option key={freq} value={freq}>
                          {
                            PRODUCER_REPORT_FREQUENCY_LABELS[
                              freq as ProducerReportFrequency
                            ]
                          }
                        </option>
                      ))}
                    </select>
                    <p className="mt-1.5 text-xs text-gray-500">
                      Ընկերության email-ին ուղարկվող ցուցադրության հաշվետվության
                      պարբերականությունը։ Ադմին մուտքից ամեն օր ստուգվում է։
                    </p>
                  </div>

                  <div className="flex items-center gap-4 pt-4 border-t border-gray-200">
                    <button
                      type="submit"
                      className="flex-1 px-6 py-3 bg-gradient-to-r from-purple-600 to-pink-600 text-white rounded-lg font-medium hover:from-purple-700 hover:to-pink-700 transition-all"
                    >
                      {isAddModalOpen ? 'Ավելացնել' : 'Պահպանել'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsAddModalOpen(false);
                        setIsEditModalOpen(false);
                        setSelectedMovie(null);
                      }}
                      className="px-6 py-3 bg-gray-100 text-gray-700 rounded-lg font-medium hover:bg-gray-200 transition-colors"
                    >
                      Չեղարկել
                    </button>
                  </div>
                </form>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {testMovie && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="w-full max-w-md rounded-xl bg-white p-5 shadow-xl">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="font-semibold text-gray-900">
                  Թեստային հաշվետվություն
                </h3>
                <button
                  type="button"
                  onClick={() => setTestMovie(null)}
                  className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <p className="mb-3 text-sm text-gray-600">
                «{testMovie.title}» ֆիլմի հաշվետվությունը կգնա այս email-ին, ոչ
                արտադրողին։
              </p>
              <label className="mb-1 block text-xs font-medium text-gray-500">
                Email
              </label>
              <input
                type="email"
                value={testEmail}
                onChange={(e) => setTestEmail(e.target.value)}
                placeholder="email@example.com"
                className="mb-4 w-full rounded-lg border border-gray-300 px-4 py-2 focus:outline-none focus:ring-2 focus:ring-purple-500"
              />
              <p className="mb-2 text-xs font-medium text-gray-500">
                Ժամանակահատված
              </p>
              <div className="mb-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => applyTestPeriod('current')}
                  className="rounded-lg border border-gray-200 px-3 py-1.5 text-xs text-gray-700 hover:bg-gray-50"
                >
                  Այս շաբաթ
                </button>
                <button
                  type="button"
                  onClick={() => applyTestPeriod('previous')}
                  className="rounded-lg border border-gray-200 px-3 py-1.5 text-xs text-gray-700 hover:bg-gray-50"
                >
                  Նախորդ շաբաթ
                </button>
              </div>
              <div className="mb-4 grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs text-gray-500">
                    Սկիզբ
                  </label>
                  <input
                    type="date"
                    value={testFrom}
                    onChange={(e) => setTestFrom(e.target.value)}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-gray-500">
                    Ավարտ
                  </label>
                  <input
                    type="date"
                    value={testTo}
                    onChange={(e) => setTestTo(e.target.value)}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setTestMovie(null)}
                  className="rounded-lg bg-gray-100 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-200"
                >
                  Չեղարկել
                </button>
                <button
                  type="button"
                  onClick={() => void handleSendTestReport()}
                  disabled={sendingTest}
                  className="rounded-lg bg-black px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                >
                  {sendingTest ? 'Ուղարկվում է…' : 'Ուղարկել'}
                </button>
              </div>
            </div>
          </div>
        )}

        {ticketsMovie && (
          <MovieTicketsModal
            movie={{
              id: ticketsMovie.id,
              title: ticketsMovie.title,
              image: ticketsMovie.image,
            }}
            onClose={() => setTicketsMovie(null)}
          />
        )}

        {transfersMovie && (
          <MovieRoyaltyTransfersModal
            movie={{
              id: transfersMovie.id,
              title: transfersMovie.title,
            }}
            onClose={() => setTransfersMovie(null)}
          />
        )}
      </div>
    </AdminLayout>
  );
}
