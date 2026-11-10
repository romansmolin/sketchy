import './reflect-metadata.server'
import { Container } from 'inversify'
import { DI_TOKENS } from './tokens'
import {
    IUserRepository,
    GetCurrentUserController,
    GetCurrentUserUseCase,
    PrismaUserRepository,
} from '@/entities/user'
import { IGenerationRepository } from '@/entities/generation/api/server/interfaces/generation-repository.interface'
import { PrismaGenerationRepository } from '@/entities/generation/api/server/repositories/prisma-generation.repository'
import { ProcessGenerationUseCase } from '@/entities/generation/api/server/use-cases/process-generation.usecase'
import { GetGenerationsUseCase } from '@/entities/generation/api/server/use-cases/get-generations.usecase'
import { GetGenerationUseCase } from '@/entities/generation/api/server/use-cases/get-generation.usecase'
import { DeleteGenerationUseCase } from '@/entities/generation/api/server/use-cases/delete-generation.usecase'
import { GetGalleryUseCase } from '@/entities/generation/api/server/use-cases/get-gallery.usecase'
import { IEditProjectRepository } from '@/entities/edit-project/api/server/interfaces/edit-project-repository.interface'
import { PrismaEditProjectRepository } from '@/entities/edit-project/api/server/repositories/prisma-edit-project.repository'
import { IImageEditProvider } from '@/entities/edit-project/api/server/interfaces/image-edit-provider.interface'
import { GeminiImageEditProvider } from '@/entities/edit-project/api/server/adapters/gemini-image-edit.provider'
import { CreateProjectUseCase } from '@/entities/edit-project/api/server/use-cases/create-project.usecase'
import { GetProjectsUseCase } from '@/entities/edit-project/api/server/use-cases/get-projects.usecase'
import { GetProjectUseCase } from '@/entities/edit-project/api/server/use-cases/get-project.usecase'
import { ApplyEditUseCase } from '@/entities/edit-project/api/server/use-cases/apply-edit.usecase'
import { DeleteProjectUseCase } from '@/entities/edit-project/api/server/use-cases/delete-project.usecase'
import { CreateCollageProjectUseCase } from '@/entities/edit-project/api/server/use-cases/create-collage-project.usecase'
import { ICreditRepository } from '@/entities/credit/api/server/interfaces/credit-repository.interface'
import { PrismaCreditRepository } from '@/entities/credit/api/server/repositories/prisma-credit.repository'
import { GetBalanceUseCase } from '@/entities/credit/api/server/use-cases/get-balance.usecase'
import { PurchaseCreditsUseCase } from '@/entities/credit/api/server/use-cases/purchase-credits.usecase'
import { GetWalletUseCase } from '@/entities/credit/api/server/use-cases/get-wallet.usecase'
import { PurchaseCreditsController } from '@/entities/credit/api/server/controller/purchase-credits.controller'
import { GetWalletController } from '@/entities/credit/api/server/controller/get-wallet.controller'
import { IGeminiAiService } from '@/shared/lib/ai/gemini/gemini-ai.interface'
import { GaminiAiServie } from '@/shared/lib/ai/gemini/gemini-ai.service'
import { IPaymentTokenRepository } from '@/entities/payment/api/server/interfaces/payment-token-repository.interface'
import { PrismaPaymentTokenRepository } from '@/entities/payment/api/server/repositories/prisma-payment-token.repository'
import { PaymentGatewayAdapter } from '@/entities/payment/api/server/interfaces/payment-gateway.interface'
import { SecureProcessorAdapter } from '@/entities/payment/api/server/adapters/secure-processor.adapter'
import { CreatePaymentCheckoutUseCase } from '@/entities/payment/api/server/use-cases/create-payment-checkout.usecase'
import { HandleReturnUseCase } from '@/entities/payment/api/server/use-cases/handle-return.usecase'
import { HandlePaymentWebhookUseCase } from '@/entities/payment/api/server/use-cases/handle-payment-webhook.usecase'
import { SecureProcessorReturnController } from '@/entities/payment/api/server/controller/secure-processor-return.controller'
import { SecureProcessorWebhookController } from '@/entities/payment/api/server/controller/secure-processor-webhook.controller'
import { ICanvasRepository } from '@/entities/canvas/api/server/interfaces/canvas-repository.interface'
import { PrismaCanvasRepository } from '@/entities/canvas/api/server/repositories/prisma-canvas.repository'
import { GetProjectCanvasUseCase } from '@/entities/canvas/api/server/use-cases/get-project-canvas.usecase'
import { SaveProjectCanvasUseCase } from '@/entities/canvas/api/server/use-cases/save-project-canvas.usecase'
import { IBackgroundRemovalProvider } from '@/entities/canvas/api/server/interfaces/background-removal-provider.interface'
import { UnconfiguredBackgroundRemovalProvider } from '@/entities/canvas/api/server/adapters/unconfigured-background-removal.provider'
import { ChargeCanvasHdExportUseCase } from '@/entities/canvas/api/server/use-cases/charge-canvas-hd-export.usecase'
import { RemoveBackgroundUseCase } from '@/entities/canvas/api/server/use-cases/remove-background.usecase'
import { ICanvasRedesignRunRepository } from '@/entities/canvas/api/server/interfaces/canvas-redesign-run-repository.interface'
import { PrismaCanvasRedesignRunRepository } from '@/entities/canvas/api/server/repositories/prisma-canvas-redesign-run.repository'
import { ICanvasRedesignProvider } from '@/entities/canvas/api/server/interfaces/canvas-redesign-provider.interface'
import { GeminiCanvasRedesignProvider } from '@/entities/canvas/api/server/adapters/gemini-canvas-redesign.provider'
import { RedesignCanvasUseCase } from '@/entities/canvas/api/server/use-cases/redesign-canvas.usecase'
import { ListProjectCanvasesUseCase } from '@/entities/canvas/api/server/use-cases/list-project-canvases.usecase'
import { CreateProjectCanvasUseCase } from '@/entities/canvas/api/server/use-cases/create-project-canvas.usecase'
import { DeleteProjectCanvasUseCase } from '@/entities/canvas/api/server/use-cases/delete-project-canvas.usecase'
import { GenerateCreativeSeriesUseCase } from '@/entities/canvas/api/server/use-cases/generate-creative-series.usecase'
import { ICanvasSeriesRunRepository } from '@/entities/canvas/api/server/interfaces/canvas-series-run-repository.interface'
import { PrismaCanvasSeriesRunRepository } from '@/entities/canvas/api/server/repositories/prisma-canvas-series-run.repository'
import { ICanvasImageInspector } from '@/entities/canvas/api/server/interfaces/canvas-image-inspector.interface'
import { SharpCanvasImageInspector } from '@/entities/canvas/api/server/adapters/sharp-canvas-image-inspector'
import { IAdminRepository } from '@/entities/admin/api/server/interfaces/admin-repository.interface'
import { PrismaAdminRepository } from '@/entities/admin/api/server/repositories/prisma-admin.repository'
import { GetUserActivityUseCase } from '@/entities/admin/api/server/use-cases/get-user-activity.usecase'
import { GenerateReceiptUseCase } from '@/entities/admin/api/server/use-cases/generate-receipt.usecase'
import { IDemoReportRepository } from '@/entities/admin/api/server/interfaces/demo-report-repository.interface'
import { PrismaDemoReportRepository } from '@/entities/admin/api/server/repositories/prisma-demo-report.repository'
import { DemoReportUseCase } from '@/entities/admin/api/server/use-cases/demo-report.usecase'

/**
 * IoC container for server-side dependency injection
 * This container is used to bind and resolve dependencies
 */
export const container = new Container({
    defaultScope: 'Singleton',
})

/**
 * Initialize container with bindings
 */
export function initializeContainer(): void {
    // User entity bindings
    container.bind<IUserRepository>(DI_TOKENS.UserRepository).to(PrismaUserRepository)
    container.bind<GetCurrentUserUseCase>(DI_TOKENS.GetCurrentUserUseCase).to(GetCurrentUserUseCase)
    container.bind(GetCurrentUserController).toSelf()

    // Generation entity bindings
    container.bind<IGenerationRepository>('IGenerationRepository').to(PrismaGenerationRepository)
    container.bind<IGeminiAiService>('IGeminiAiService').to(GaminiAiServie)
    container.bind(ProcessGenerationUseCase).toSelf()
    container.bind(GetGenerationsUseCase).toSelf()
    container.bind(GetGenerationUseCase).toSelf()
    container.bind(DeleteGenerationUseCase).toSelf()
    container.bind(GetGalleryUseCase).toSelf()

    // Edit project (chat photo editor) bindings
    container.bind<IEditProjectRepository>('IEditProjectRepository').to(PrismaEditProjectRepository)
    container.bind<IImageEditProvider>('IImageEditProvider').to(GeminiImageEditProvider)
    container.bind(CreateProjectUseCase).toSelf()
    container.bind(GetProjectsUseCase).toSelf()
    container.bind(GetProjectUseCase).toSelf()
    container.bind(ApplyEditUseCase).toSelf()
    container.bind(DeleteProjectUseCase).toSelf()
    container.bind(CreateCollageProjectUseCase).toSelf()

    // Credit entity bindings
    container.bind<ICreditRepository>('ICreditRepository').to(PrismaCreditRepository)
    container.bind(GetBalanceUseCase).toSelf()
    container.bind(PurchaseCreditsUseCase).toSelf()
    container.bind(GetWalletUseCase).toSelf()
    container.bind(PurchaseCreditsController).toSelf()
    container.bind(GetWalletController).toSelf()

    // Payment entity bindings
    container.bind<IPaymentTokenRepository>('IPaymentTokenRepository').to(PrismaPaymentTokenRepository)
    container.bind<PaymentGatewayAdapter>('PaymentGatewayAdapter').to(SecureProcessorAdapter)
    container.bind(CreatePaymentCheckoutUseCase).toSelf()
    container.bind(HandleReturnUseCase).toSelf()
    container.bind(HandlePaymentWebhookUseCase).toSelf()
    container.bind(SecureProcessorReturnController).toSelf()
    container.bind(SecureProcessorWebhookController).toSelf()

    // Canvas entity bindings
    container.bind<ICanvasRepository>('ICanvasRepository').to(PrismaCanvasRepository)
    container.bind(GetProjectCanvasUseCase).toSelf()
    container.bind(SaveProjectCanvasUseCase).toSelf()
    // No background-removal provider is approved yet: fails closed with 503.
    container
        .bind<IBackgroundRemovalProvider>('IBackgroundRemovalProvider')
        .to(UnconfiguredBackgroundRemovalProvider)
    container.bind(ChargeCanvasHdExportUseCase).toSelf()
    container.bind(RemoveBackgroundUseCase).toSelf()
    container
        .bind<ICanvasRedesignRunRepository>('ICanvasRedesignRunRepository')
        .to(PrismaCanvasRedesignRunRepository)
    container.bind<ICanvasRedesignProvider>('ICanvasRedesignProvider').to(GeminiCanvasRedesignProvider)
    container.bind(RedesignCanvasUseCase).toSelf()
    container.bind(ListProjectCanvasesUseCase).toSelf()
    container.bind(CreateProjectCanvasUseCase).toSelf()
    container.bind(DeleteProjectCanvasUseCase).toSelf()
    container
        .bind<ICanvasSeriesRunRepository>('ICanvasSeriesRunRepository')
        .to(PrismaCanvasSeriesRunRepository)
    container.bind<ICanvasImageInspector>('ICanvasImageInspector').to(SharpCanvasImageInspector)
    container.bind(GenerateCreativeSeriesUseCase).toSelf()

    // Admin bindings
    container.bind<IAdminRepository>('IAdminRepository').to(PrismaAdminRepository)
    container.bind(GetUserActivityUseCase).toSelf()
    container.bind(GenerateReceiptUseCase).toSelf()
    container.bind<IDemoReportRepository>('IDemoReportRepository').to(PrismaDemoReportRepository)
    container.bind(DemoReportUseCase).toSelf()
}

// Initialize container on module load
initializeContainer()
