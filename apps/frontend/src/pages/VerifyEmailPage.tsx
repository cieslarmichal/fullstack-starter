import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';
import { Loader2, Mail } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate, useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { z } from 'zod';

import { Button } from '@/components/ui/Button';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/Form';
import { Input } from '@/components/ui/Input';
import { emailSchema } from '@/lib/authSchemas';
import { resendVerification } from '../api/queries/resendVerification';
import { verifyEmail } from '../api/queries/verifyEmail';
import EmailConfirmationStep from '../components/EmailConfirmationStep';
import { site } from '../config';
import { useSEO } from '../hooks/useSEO';

const resendSchema = z.object({
  email: emailSchema,
});

type ResendFormValues = z.infer<typeof resendSchema>;

export default function VerifyEmailPage() {
  useSEO({ title: `Verify Email - ${site.name}`, noindex: true });

  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') ?? '';
  // A query rather than an effect: the token is single-use, so the request must not be sent twice.
  const { isSuccess: emailVerified, isLoading: loading } = useQuery({
    queryKey: ['verifyEmail', token],
    queryFn: () => verifyEmail({ token }),
    enabled: token !== '',
    staleTime: Infinity,
    gcTime: Infinity,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const [showResendForm, setShowResendForm] = useState(false);
  const [emailResent, setEmailResent] = useState(false);
  const navigate = useNavigate();

  const resendForm = useForm<ResendFormValues>({
    resolver: zodResolver(resendSchema),
    mode: 'onTouched',
    defaultValues: { email: '' },
  });

  async function handleResendVerification(values: ResendFormValues) {
    try {
      await resendVerification({ email: values.email });
      setShowResendForm(false);
      setEmailResent(true);
    } catch {
      toast.error('Failed to send the email. Please try again.');
    }
  }

  const renderContent = () => {
    if (loading) {
      return (
        <div className="space-y-6">
          <div className="flex items-center gap-4">
            <div className="h-12 w-12 rounded-full bg-gray-100 flex items-center justify-center shrink-0 border border-gray-200">
              <Loader2 className="h-6 w-6 text-black animate-spin" />
            </div>
            <div>
              <h2 className="text-2xl font-bold text-black">Verifying account...</h2>
            </div>
          </div>
          <p className="text-gray-600">Please wait while we verify your account.</p>
        </div>
      );
    }

    if (emailVerified) {
      return (
        <EmailConfirmationStep
          title="Account activated!"
          message="You can now sign in and start using the platform."
          buttonText="Go to sign in"
          onButtonClick={() => navigate('/login')}
          icon="check"
        />
      );
    }

    if (emailResent) {
      return (
        <EmailConfirmationStep
          title="Verification link sent"
          message="Click the link in the email to activate your account and start using the platform."
          buttonText="Go to sign in"
          onButtonClick={() => navigate('/login')}
        />
      );
    }

    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl font-bold text-black mb-2">Verification failed</h2>
          <p className="text-gray-600">The verification link has expired or is invalid.</p>
        </div>
        {!showResendForm ? (
          <Button
            onClick={() => setShowResendForm(true)}
            className="w-full h-11 font-medium transition-all duration-200 shadow-sm hover:shadow-md"
          >
            <Mail className="h-4 w-4 mr-2" />
            Send a new verification link
          </Button>
        ) : (
          <Form {...resendForm}>
            <form
              onSubmit={resendForm.handleSubmit(handleResendVerification)}
              className="space-y-4"
            >
              <FormField
                control={resendForm.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel htmlFor="email">Email</FormLabel>
                    <FormControl>
                      <Input
                        id="email"
                        placeholder="name@domain.com"
                        type="email"
                        className="h-11"
                        autoComplete="email"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <Button
                type="submit"
                className="w-full h-11 font-medium transition-all duration-200 shadow-sm hover:shadow-md"
                disabled={!resendForm.formState.isValid || resendForm.formState.isSubmitting}
              >
                {resendForm.formState.isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Sending...
                  </>
                ) : (
                  'Send verification link'
                )}
              </Button>
            </form>
          </Form>
        )}
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-gray-50 flex justify-center pt-32">
      <div className="w-full max-w-md space-y-6 px-6">
        <div className="bg-white rounded-xl border border-gray-200 shadow-lg p-6">{renderContent()}</div>
      </div>
    </div>
  );
}
